import assert from 'node:assert'

/**
 * Port of `java.util.Random` for exact Java sequence compatibility.
 */
export class JavaRandom {
  private static readonly LcgMultiplier = 0x5_de_ec_e6_6dn
  private static readonly LcgIncrement = 0xbn
  private static readonly SeedMask48Bit = (1n << 48n) - 1n
  private static readonly Int32Max = 2_147_483_647

  private seed: bigint

  constructor(seed: bigint) {
    this.seed = (seed ^ JavaRandom.LcgMultiplier) & JavaRandom.SeedMask48Bit
  }

  /**
   * Shuffles the array in place using the same algorithm as `java.util.Collections.shuffle(list, random)`.
   */
  public shuffleInPlace(list: unknown[]): void {
    for (let index = list.length; index > 1; index--) {
      const swapIndex = this.nextIntBelow(index)
      const temporary = list[index - 1]
      list[index - 1] = list[swapIndex]
      list[swapIndex] = temporary
    }
  }

  /**
   * Mirrors `java.util.Random.nextInt(int bound)` and returns an integer in `[0, bound)`.
   */
  public nextIntBelow(bound: number): number {
    assert.ok(
      Number.isInteger(bound) && bound > 0 && bound <= JavaRandom.Int32Max,
      `bound must be an integer between 1 and ${JavaRandom.Int32Max}. Given ${bound}`
    )

    const boundMinusOne = bound - 1

    let rawValue = this.nextBits(31)
    if ((bound & boundMinusOne) === 0) {
      return Number((BigInt(bound) * BigInt(rawValue)) >> 31n)
    }

    // Reject the incomplete upper bucket so results stay uniform (mirrors Java's 32-bit signed overflow check).
    let remainder = rawValue % bound
    while (rawValue - remainder + boundMinusOne > JavaRandom.Int32Max) {
      rawValue = this.nextBits(31)
      remainder = rawValue % bound
    }

    return remainder
  }

  /**
   * Mirrors `java.util.Random.next(int bits)`.
   */
  private nextBits(bits: number): number {
    this.seed = (this.seed * JavaRandom.LcgMultiplier + JavaRandom.LcgIncrement) & JavaRandom.SeedMask48Bit
    return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits)))
  }
}
