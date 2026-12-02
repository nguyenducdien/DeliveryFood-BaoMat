import crypto from "crypto";

/**
 * Envelope Encryption (AEAD AES-256-GCM + DEK/KEK + AAD)
 * Tuân thủ chuẩn Chương 3 · Mục 3.2 (An toàn và bảo mật ứng dụng di động - KMA)
 *
 * Kiến trúc:
 * - DEK (Data Encryption Key): Khóa AES-256 sinh ngẫu nhiên cho từng bản ghi.
 * - KEK (Key Encryption Key): Khóa chủ từ môi trường (KMS_KEK_V1), tách biệt khỏi DB.
 * - AEAD AES-256-GCM: Nonce/IV 12 byte duy nhất + Auth Tag 16 byte.
 * - AAD (Additional Authenticated Data): Ràng buộc bản mã với ngữ cảnh (userId, orderId),
 *   chống tráo đổi bản mã giữa các bản ghi trong CSDL.
 */

const ALGORITHM = "aes-256-gcm";
const CRYPTO_VERSION = 1;
const DEFAULT_KEK_REF = "kek-v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEK_BYTES = 32;
const ENCRYPTED_PLACEHOLDER = "[ENCRYPTED_AEAD_V1]";

/**
 * Lấy Key Encryption Key (KEK) 256-bit từ biến môi trường.
 * Không lưu khóa trực tiếp trong mã nguồn.
 */
function getKekBuffer(kekRef = DEFAULT_KEK_REF) {
  const rawKek = process.env.KMS_KEK_V1;
  if (rawKek && /^[0-9a-fA-F]{64}$/.test(rawKek.trim())) {
    return Buffer.from(rawKek.trim(), "hex");
  }
  if (rawKek && rawKek.trim().length > 0) {
    return crypto.createHash("sha256").update(rawKek.trim()).digest();
  }
  // Fallback an toàn cho môi trường dev nếu chưa cấu hình riêng KMS_KEK_V1 trong .env
  const fallbackSeed = process.env.JWT_ACCESS_KEY || process.env.JWT_REFRESH_KEY;
  if (!fallbackSeed) {
    throw new Error("Thiếu cấu hình KMS_KEK_V1 trong biến môi trường để mã hóa/giải mã CSDL.");
  }
  return crypto
    .createHash("sha256")
    .update(`deliveryfood-kms-${kekRef}:${fallbackSeed}`)
    .digest();
}

function wrapDek(dekBuffer, kekRef = DEFAULT_KEK_REF) {
  const kek = getKekBuffer(kekRef);
  const iv = crypto.randomBytes(IV_BYTES);
  const aad = Buffer.from(`DeliveryFood/kms/wrap/v1/${kekRef}`, "utf8");

  const cipher = crypto.createCipheriv(ALGORITHM, kek, iv);
  cipher.setAAD(aad);
  const encryptedDek = Buffer.concat([cipher.update(dekBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Định dạng wrapped_dek: [IV (12B)] + [Ciphertext (32B)] + [Tag (16B)]
  return Buffer.concat([iv, encryptedDek, tag]).toString("base64");
}

function unwrapDek(wrappedDekBase64, kekRef = DEFAULT_KEK_REF) {
  const kek = getKekBuffer(kekRef);
  const raw = Buffer.from(wrappedDekBase64, "base64");
  if (raw.length !== IV_BYTES + DEK_BYTES + TAG_BYTES) {
    throw new Error("Định dạng wrapped_dek không hợp lệ");
  }

  const iv = raw.subarray(0, IV_BYTES);
  const encryptedDek = raw.subarray(IV_BYTES, IV_BYTES + DEK_BYTES);
  const tag = raw.subarray(IV_BYTES + DEK_BYTES);
  const aad = Buffer.from(`DeliveryFood/kms/wrap/v1/${kekRef}`, "utf8");

  const decipher = crypto.createDecipheriv(ALGORITHM, kek, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encryptedDek), decipher.final()]);
}

export function buildOrderAad(userId, orderId) {
  return Buffer.from(`DeliveryFood/backend/v1/order/${String(userId)}/${String(orderId)}`, "utf8");
}

export function buildUserAad(userId) {
  return Buffer.from(`DeliveryFood/backend/v1/user/${String(userId)}`, "utf8");
}

/**
 * Mã hóa một object dữ liệu bằng Envelope Encryption (DEK + KEK + AES-256-GCM + AAD)
 */
export function encryptEnvelope(plaintextObj, aadBuffer, kekRef = DEFAULT_KEK_REF) {
  const dek = crypto.randomBytes(DEK_BYTES);
  const nonce = crypto.randomBytes(IV_BYTES);
  const plaintext = Buffer.from(JSON.stringify(plaintextObj), "utf8");

  const cipher = crypto.createCipheriv(ALGORITHM, dek, nonce);
  if (aadBuffer) {
    cipher.setAAD(aadBuffer);
  }
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const ciphertextWithTag = Buffer.concat([ciphertext, tag]);
  const wrappedDek = wrapDek(dek, kekRef);

  // Xóa DEK khỏi bộ nhớ đệm sau khi dùng
  dek.fill(0);

  return {
    crypto_version: CRYPTO_VERSION,
    kek_ref: kekRef,
    wrapped_dek: wrappedDek,
    nonce: nonce.toString("base64"),
    ciphertext_with_tag: ciphertextWithTag.toString("base64")
  };
}

/**
 * Giải mã một gói Envelope Encryption; ném lỗi nếu sai Tag, sai AAD hoặc sai định dạng.
 */
export function decryptEnvelope(envelope, aadBuffer) {
  if (!envelope || envelope.crypto_version !== CRYPTO_VERSION) {
    throw new Error("Phiên bản gói mã hóa không được hỗ trợ");
  }
  const nonce = Buffer.from(envelope.nonce, "base64");
  const ciphertextWithTag = Buffer.from(envelope.ciphertext_with_tag, "base64");
  if (nonce.length !== IV_BYTES || ciphertextWithTag.length < TAG_BYTES) {
    throw new Error("Độ dài nonce hoặc ciphertext_with_tag không hợp lệ");
  }

  const ciphertext = ciphertextWithTag.subarray(0, ciphertextWithTag.length - TAG_BYTES);
  const tag = ciphertextWithTag.subarray(ciphertextWithTag.length - TAG_BYTES);

  const dek = unwrapDek(envelope.wrapped_dek, envelope.kek_ref || DEFAULT_KEK_REF);
  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, dek, nonce);
    if (aadBuffer) {
      decipher.setAAD(aadBuffer);
    }
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(plaintext.toString("utf8"));
  } finally {
    dek.fill(0);
  }
}

/**
 * Mã hóa thông tin PII của User (phone, address) trước khi lưu MongoDB
 */
export function encryptUserFields(userId, { phone, address }) {
  const payload = {
    phone: phone ?? "",
    address: address ?? ""
  };
  const envelope = encryptEnvelope(payload, buildUserAad(userId));
  return {
    pii_envelope: envelope,
    phone: payload.phone ? ENCRYPTED_PLACEHOLDER : "",
    address: payload.address ? ENCRYPTED_PLACEHOLDER : ""
  };
}

/**
 * Giải mã PII của User (hỗ trợ cả bản ghi cũ chưa mã hóa)
 */
export function decryptUserObject(userObj) {
  if (!userObj) return userObj;
  const plainObj = typeof userObj.toJSON === "function" ? userObj.toJSON() : { ...userObj };

  if (plainObj.pii_envelope && plainObj.pii_envelope.ciphertext_with_tag) {
    try {
      const decrypted = decryptEnvelope(plainObj.pii_envelope, buildUserAad(plainObj._id));
      plainObj.phone = decrypted.phone ?? "";
      plainObj.address = decrypted.address ?? "";
    } catch (err) {
      console.error("Cảnh báo giải mã User PII thất bại (sai AAD/Tag/Key):", err.message);
    }
  }
  delete plainObj.pii_envelope;
  return plainObj;
}

/**
 * Mã hóa thông tin PII của Order (shipping_address, note) trước khi lưu vào MongoDB
 */
export function applyOrderPiiEncryption(orderDoc) {
  if (!orderDoc) return;
  const userId = orderDoc.user_id?._id || orderDoc.user_id;
  const orderId = orderDoc._id;
  const payload = {
    shipping_address: orderDoc.shipping_address ?? "",
    note: orderDoc.note ?? ""
  };
  orderDoc.pii_envelope = encryptEnvelope(payload, buildOrderAad(userId, orderId));
  orderDoc.shipping_address = ENCRYPTED_PLACEHOLDER;
  orderDoc.note = payload.note ? ENCRYPTED_PLACEHOLDER : "";
}

/**
 * Giải mã thông tin PII của Order (bao gồm cả user_id / shipper_id nếu được populate)
 */
export function decryptOrderObject(orderObj) {
  if (!orderObj) return orderObj;
  const plainObj = typeof orderObj.toJSON === "function" ? orderObj.toJSON() : { ...orderObj };

  const userId = plainObj.user_id?._id || plainObj.user_id;
  const orderId = plainObj._id;

  if (plainObj.pii_envelope && plainObj.pii_envelope.ciphertext_with_tag && userId && orderId) {
    try {
      const decrypted = decryptEnvelope(plainObj.pii_envelope, buildOrderAad(userId, orderId));
      plainObj.shipping_address = decrypted.shipping_address ?? "";
      plainObj.note = decrypted.note ?? "";
    } catch (err) {
      console.error("Cảnh báo giải mã Order PII thất bại (sai AAD/Tag/Key):", err.message);
    }
  }
  delete plainObj.pii_envelope;

  if (plainObj.user_id && typeof plainObj.user_id === "object" && plainObj.user_id._id) {
    plainObj.user_id = decryptUserObject(plainObj.user_id);
  }
  if (plainObj.shipper_id && typeof plainObj.shipper_id === "object" && plainObj.shipper_id._id) {
    plainObj.shipper_id = decryptUserObject(plainObj.shipper_id);
  }

  return plainObj;
}

export { ENCRYPTED_PLACEHOLDER };
