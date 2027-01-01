import nbt from 'prismarine-nbt'

export async function parseEncodedNbt<T>(base64: string): Promise<T> {
  const decoded = Buffer.from(base64, 'base64')
  const parsed = await nbt.parse(decoded)
  return nbt.simplify(parsed.parsed) as T
}
