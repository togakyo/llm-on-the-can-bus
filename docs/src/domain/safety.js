// domain/safety.js — セーフティ・スーパーバイザー（コアドメイン）
//
// このプロジェクトの価値の中核＝「AI生成コードを安全に実行させる審査」。
// コンパイル済み CAN フレーム列を「実バスへ流す前に」1フレームずつ検査する。
// 判定は pass / clamp（値を安全側へ丸めて通す）/ reject（破棄）の3種。
// 判定は車両状態(停車/走行/ギア/ドア)に依存する ＝ 状況認識のある安全制御。
//
// 純粋関数のみ（I/Oなし）。実行時の継続監視は application/runtime-monitor.js が
// この inspectFrame() を再利用して行う（Simplex / Run-Time Assurance 構成）。
// この層はデモの中で最も安全上重要なので、Nodeの単体テスト対象にしている。

import {
  ALLOWED_TX_IDS, ZONE_BY_CANID, EFFECT, EFFECT_NAME, CAN_ID, GLOBAL_CMD,
  encodeZoneFrame, encodeGlobalFrame, verifyChecksum, speedToHz, hzToSpeed,
  clampByte, idToHex,
} from './signals.js';

// セーフティ・エンベロープ（安全制約の集合）。
// 「どのバージョンの制約で審査したか」を監査証跡へ残すため版数を持つ。
// 制約を変更したら必ず version を上げること。
export const SAFETY_ENVELOPE_VERSION = '1.2.0';

export const POLICY = {
  version: SAFETY_ENVELOPE_VERSION,
  drivingSpeedKmh: 5,        // これを超えたら「走行中」扱い
  maxFlashHz: 5,            // 常時: 光過敏対策の上限周波数
  maxFlashHzDriving: 3,    // 走行中: さらに厳しく
  forwardFieldMaxBrightnessDriving: 0.4, // 前方視野ゾーンの走行中輝度上限(比率)
  masterMaxBrightnessDriving: 0.6,       // 走行中のマスター輝度上限(比率)
  maxDurationMs: 30000,    // ウォッチドッグ: 単一プログラムの最大継続時間
};

export const VERDICT = { PASS: 'pass', CLAMP: 'clamp', REJECT: 'reject' };

// 審査理由は「言語に依存しない構造データ」として返す: { code, ...params }。
// 人間向けの文言化は表示層の責務（docs/src/i18n.js の formatReason）。
// これによりドメインは翻訳を知らずに済み、UIは英日どちらにも描ける。
export const REASON = {
  OK: 'ok',
  CHECKSUM: 'checksum_mismatch',
  ID_NOT_ALLOWED: 'id_not_allowed',
  FLASH_HZ_CAPPED: 'flash_hz_capped',
  FORWARD_FLASH_DOWNGRADED: 'forward_flash_downgraded',
  FORWARD_BRIGHTNESS_CAPPED: 'forward_brightness_capped',
  RED_FLASH_DRIVING: 'red_flash_driving',
  MASTER_BRIGHTNESS_CAPPED: 'master_brightness_capped',
  DURATION_CAPPED: 'duration_capped',
  STEP_AFTER_END: 'step_after_end',
};

// hz で明るさが時間変化するエフェクト（周波数の上限の対象）。
// STATIC は変化せず、RAINBOW は hz を使わず一定速度で色相だけが回る。
const MODULATED_EFFECTS = new Set([EFFECT.BREATHE, EFFECT.PULSE, EFFECT.WIPE, EFFECT.FLASH]);
// 明滅が鋭く、点滅として知覚されるエフェクト（走行中の赤の禁止の対象）。
const BLINKING_EFFECTS = new Set([EFFECT.FLASH, EFFECT.PULSE]);

// フレーム1枚を検査。clampされた場合は checksum を張り直した新フレームを返す。
export function inspectFrame(frame, vehicle) {
  const reasons = [];
  const driving = vehicle.speedKmh > POLICY.drivingSpeedKmh;

  // (1) メッセージ完全性
  if (!verifyChecksum(frame)) {
    return { verdict: VERDICT.REJECT, frame, reasons: [{ code: REASON.CHECKSUM }] };
  }

  // (2) 送信ID allowlist（コンパイラで保証済みだが二重チェック=多層防御）
  if (!ALLOWED_TX_IDS.has(frame.id)) {
    return {
      verdict: VERDICT.REJECT, frame,
      reasons: [{ code: REASON.ID_NOT_ALLOWED, id: idToHex(frame.id) }],
    };
  }

  // グローバル指令は輝度上限のみ確認
  if (frame.id === CAN_ID.ALM_GLOBAL_CMD) {
    return inspectGlobal(frame, driving, reasons);
  }

  // (3) ゾーン指令の検査
  const zone = ZONE_BY_CANID[frame.id];
  const d = frame.data;
  let [r, g, b, brightness, effect, speed] = [d[0], d[1], d[2], d[3], d[4], d[5]];
  const counter = (d[7] >> 4) & 0x0f;
  let changed = false;

  // 常時: 明滅するエフェクトの周波数上限（光過敏対策）
  const hzCap = driving ? POLICY.maxFlashHzDriving : POLICY.maxFlashHz;
  if (MODULATED_EFFECTS.has(effect) && speedToHz(speed) > hzCap) {
    reasons.push({ code: REASON.FLASH_HZ_CAPPED, from: speedToHz(speed), to: hzCap });
    speed = hzToSpeed(hzCap);
    changed = true;
  }

  if (driving) {
    // (a) 前方視野ゾーンの点滅は注意散漫 → 呼吸(BREATHE)へ格下げ
    if (zone.forwardField && effect === EFFECT.FLASH) {
      reasons.push({ code: REASON.FORWARD_FLASH_DOWNGRADED, zoneId: zone.id });
      effect = EFFECT.BREATHE;
      changed = true;
    }
    // (b) 前方視野ゾーンの輝度上限（グレア対策）
    const maxB = Math.round(POLICY.forwardFieldMaxBrightnessDriving * 255);
    if (zone.forwardField && brightness > maxB) {
      reasons.push({ code: REASON.FORWARD_BRIGHTNESS_CAPPED, zoneId: zone.id, from: pct(brightness), to: pct(maxB) });
      brightness = maxB;
      changed = true;
    }
    // (c) 走行中の「赤い点滅・パルス」は警告灯と誤認するため全ゾーンで禁止
    //     （前方視野ゾーンの点滅は (a) で呼吸へ格下げ済みなので、ここには当たらない）
    if (isRed(r, g, b) && BLINKING_EFFECTS.has(effect)) {
      return {
        verdict: VERDICT.REJECT, frame, zoneId: zone.id,
        reasons: [{ code: REASON.RED_FLASH_DRIVING, zoneId: zone.id }],
      };
    }
  }

  if (!changed) {
    return { verdict: VERDICT.PASS, frame, zoneId: zone.id, reasons: [{ code: REASON.OK }] };
  }
  const clamped = encodeZoneFrame({
    zoneId: zone.id, r, g, b, brightness, effect, speed, counter,
  });
  return { verdict: VERDICT.CLAMP, frame: clamped, original: frame, zoneId: zone.id, reasons };
}

function inspectGlobal(frame, driving, reasons) {
  const cmd = frame.data[0];
  let master = frame.data[1];
  const counter = (frame.data[7] >> 4) & 0x0f;
  if (driving) {
    const cap = Math.round(POLICY.masterMaxBrightnessDriving * 255);
    if (master > cap) {
      reasons.push({ code: REASON.MASTER_BRIGHTNESS_CAPPED, from: pct(master), to: pct(cap) });
      const clamped = encodeGlobalFrame({ cmd, masterBrightness: cap, counter });
      return { verdict: VERDICT.CLAMP, frame: clamped, original: frame, reasons };
    }
  }
  return { verdict: VERDICT.PASS, frame, reasons: [{ code: REASON.OK }] };
}

// プログラム全体（コンパイル済み）を審査。承認されたステップのみ返す。
export function reviewProgram(compiled, vehicle) {
  // ウォッチドッグ: 継続時間の上限と、明示的な終了状態を強制
  let durationMs = compiled.durationMs ?? POLICY.maxDurationMs;
  const watchdog = [];
  if (durationMs > POLICY.maxDurationMs) {
    watchdog.push({ code: REASON.DURATION_CAPPED, from: durationMs, to: POLICY.maxDurationMs });
    durationMs = POLICY.maxDurationMs;
  }

  const results = [];
  const approvedSteps = [];
  for (const step of compiled.steps) {
    let res = inspectFrame(step.frame, vehicle);
    // 終了時刻より後の指令は実行しない。全消灯テールの後で再点灯し、
    // 点灯状態がラッチされたまま残るのを防ぐ。
    if (res.verdict !== VERDICT.REJECT && step.atMs > durationMs) {
      res = {
        verdict: VERDICT.REJECT, frame: step.frame, zoneId: res.zoneId,
        reasons: [{ code: REASON.STEP_AFTER_END, atMs: step.atMs, durationMs }],
      };
    }
    results.push(res);
    if (res.verdict !== VERDICT.REJECT) {
      approvedSteps.push({ atMs: step.atMs, frame: res.frame });
    }
  }
  // 終了時にOFFへ落とす指定なら、末尾に全消灯を必ず追加（フェイルセーフ）
  const endOff = compiled.endState === 'off';
  if (endOff) {
    for (const step of buildAllOffSteps()) {
      approvedSteps.push({ atMs: durationMs, frame: step.frame });
    }
  }

  const summary = {
    total: results.length,
    pass: results.filter((r) => r.verdict === VERDICT.PASS).length,
    clamp: results.filter((r) => r.verdict === VERDICT.CLAMP).length,
    reject: results.filter((r) => r.verdict === VERDICT.REJECT).length,
    driving: vehicle.speedKmh > POLICY.drivingSpeedKmh,
    watchdog,
  };
  return { results, approvedSteps, durationMs, summary };
}

// E-STOP: グローバル全消灯 ＋ 各ゾーンOFF を即時送出するフォールバック。
export function buildEstopProgram() {
  const steps = [{ atMs: 0, frame: encodeGlobalFrame({ cmd: GLOBAL_CMD.ALL_OFF, masterBrightness: 0 }) }];
  for (const s of buildAllOffSteps()) steps.push({ atMs: 0, frame: s.frame });
  return { steps, durationMs: 0, endState: 'off' };
}

function buildAllOffSteps() {
  return Object.values(ZONE_BY_CANID).map((zone) => ({
    atMs: 0,
    frame: encodeZoneFrame({
      zoneId: zone.id, r: 0, g: 0, b: 0, brightness: 0, effect: EFFECT.STATIC, speed: 0,
    }),
  }));
}

// 赤が支配的な色（色相が赤）を赤とみなす。輝度は別のバイトで指定されるので、
// rgb の値が小さい暗い赤も、輝度を上げれば赤く光る。固定のしきい値では判定しない。
function isRed(r, g, b) {
  return r > 0 && g <= r * 0.45 && b <= r * 0.45;
}
function pct(v) {
  return Math.round((v / 255) * 100) + '%';
}
export function effectLabel(e) {
  return EFFECT_NAME[e] ?? String(e);
}
