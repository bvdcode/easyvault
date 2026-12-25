export const secretLength = 32;
const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const byteRange = 256;
const uniformLimit = byteRange - (byteRange % alphabet.length);

export function generateSecret(): string {
  let value = "";
  while (value.length < secretLength) {
    const bytes = crypto.getRandomValues(new Uint8Array(secretLength - value.length));
    for (const byte of bytes) {
      if (byte < uniformLimit) {
        value += alphabet[byte % alphabet.length];
      }
    }
  }
  return value;
}
