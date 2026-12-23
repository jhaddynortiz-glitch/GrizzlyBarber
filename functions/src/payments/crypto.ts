/**
 * Cifrado AES del Banco Económico (integracion-api-banco-economico-qr D1).
 * Formato comprobado con el ejemplo del manual API Market v1.4.0: llave = los 32 caracteres
 * en UTF-8, AES-256-CBC, IV aleatorio de 16 bytes antepuesto, relleno PKCS7, base64.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function keyOf(aesKey: string): Buffer {
  const key = Buffer.from(aesKey, 'utf8');
  if (key.length !== 32) throw new Error('La llave AES del banco debe tener 32 caracteres.');
  return key;
}

export function bankEncrypt(text: string, aesKey: string, iv: Buffer = randomBytes(16)): string {
  const cipher = createCipheriv('aes-256-cbc', keyOf(aesKey), iv);
  return Buffer.concat([iv, cipher.update(text, 'utf8'), cipher.final()]).toString('base64');
}

export function bankDecrypt(encrypted: string, aesKey: string): string {
  const data = Buffer.from(encrypted, 'base64');
  if (data.length < 32) throw new Error('Texto cifrado inválido.');
  const decipher = createDecipheriv('aes-256-cbc', keyOf(aesKey), data.subarray(0, 16));
  return Buffer.concat([decipher.update(data.subarray(16)), decipher.final()]).toString('utf8');
}
