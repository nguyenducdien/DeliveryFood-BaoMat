import assert from "assert";
import crypto from "crypto";
import {
  encryptEnvelope,
  decryptEnvelope,
  buildOrderAad,
  applyOrderPiiEncryption,
  decryptOrderObject,
  ENCRYPTED_PLACEHOLDER
} from "./utils/cryptoEnvelope.js";

// Thiết lập KEK tạm thời trong môi trường test (64 hex chars = 256-bit)
process.env.KMS_KEK_V1 = crypto.randomBytes(32).toString("hex");

console.log("=== KIỂM CHỨNG MÃ HÓA DỮ LIỆU CSDL (AEAD AES-256-GCM + DEK/KEK + AAD) ===");

// Ca 1: Mã hóa & giải mã đúng AAD (Slide 105 & 125)
const userId = "6710a1111111111111111111";
const orderId = "6710b2222222222222222222";
const mockOrder = {
  _id: orderId,
  user_id: userId,
  shipping_address: "Số 141 Chiến Thắng, Tân Triều, Thanh Trì, Hà Nội",
  note: "Giao giờ hành chính, không ớt"
};

applyOrderPiiEncryption(mockOrder);

assert.strictEqual(mockOrder.shipping_address, ENCRYPTED_PLACEHOLDER, "DB phải lưu placeholder thay vì bản rõ");
assert.strictEqual(Buffer.from(mockOrder.pii_envelope.nonce, "base64").length, 12, "Nonce AES-GCM phải đúng 12 byte");

const decryptedOrder = decryptOrderObject(mockOrder);
assert.strictEqual(decryptedOrder.shipping_address, "Số 141 Chiến Thắng, Tân Triều, Thanh Trì, Hà Nội");
assert.strictEqual(decryptedOrder.note, "Giao giờ hành chính, không ớt");
assert.strictEqual(decryptedOrder.pii_envelope, undefined, "Response trả về client không kèm metadata mã hóa");
console.log("[PASS] Ca 1: Mã hóa/giải mã đúng AAD & Nonce 12 byte thành công.");

// Ca 2: Đổi ngữ cảnh AAD (copy bản mã từ Đơn A sang Đơn B) -> AEAD phải từ chối
const envelope = encryptEnvelope(
  { shipping_address: "123 Giải Phóng", note: "Mật" },
  buildOrderAad(userId, orderId)
);

assert.throws(() => {
  decryptEnvelope(envelope, buildOrderAad(userId, "6710b9999999999999999999"));
}, /unable to authenticate data|Unsupported state/i);
console.log("[PASS] Ca 2: Sai AAD (đổi orderId) bị AEAD từ chối xác thực.");

// Ca 3: Sửa 1 byte trong ciphertext_with_tag -> AEAD phải từ chối
const tamperedBuf = Buffer.from(envelope.ciphertext_with_tag, "base64");
tamperedBuf[tamperedBuf.length - 1] ^= 0xff; // Đảo bit cuối của Auth Tag
const tamperedEnvelope = {
  ...envelope,
  ciphertext_with_tag: tamperedBuf.toString("base64")
};

assert.throws(() => {
  decryptEnvelope(tamperedEnvelope, buildOrderAad(userId, orderId));
}, /unable to authenticate data|Unsupported state/i);
console.log("[PASS] Ca 3: Sửa 1 byte Auth Tag bị AEAD từ chối xác thực.");

console.log("=== TẤT CẢ CÁC CA KIỂM THỬ AEAD ĐỀU ĐẠT! ===");
