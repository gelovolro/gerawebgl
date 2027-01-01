import test                       from 'node:test';
import assert                     from 'node:assert/strict';
import { Quaternion }             from '../../../core/math/quaternion.js';
import { TestAssertions }         from '../../helpers/test-assertions.mjs';
import { MATH_NON_FINITE_VALUES } from '../../test-constants/math.js';

class QuaternionTestFixtures {

    // Independent component values in vector-first order
    static IDENTITY         = Object.freeze([0, 0, 0, 1]);
    static ZERO             = Object.freeze([0, 0, 0, 0]);
    static COMPONENTS       = Object.freeze([1, -2, 2, -4]);
    static NORMALIZED       = Object.freeze([0.2, -0.4, 0.4, -0.8]);
    static UNIT_LENGTH      = 1;
    static DOUBLE_TOLERANCE = 1e-14;

    // Scales whose squared components overflow or underflow in double precision
    static EXTREME_SCALES  = Object.freeze([Number.MAX_VALUE, Number.MIN_VALUE]);
    static UNIT_DIAGONAL   = Object.freeze([0.5, -0.5, 0.5, -0.5]);
    static LARGE_IDENTITY  = Object.freeze([0, 0, 0, Number.MAX_VALUE]);
    static SMALL_HALF_TURN = Object.freeze([Number.MIN_VALUE, 0, 0, 0]);

    // A quarter of the arc from the diagonal to X leaves a 45 degree angle in quaternion space
    static DIAGONAL      = Object.freeze([2, 2, 2, 2]);
    static YZW_COMPONENT = 1 / Math.sqrt(6);

    static DIAGONAL_SAMPLE = Object.freeze([
        Math.SQRT1_2,
        this.YZW_COMPONENT,
        this.YZW_COMPONENT,
        this.YZW_COMPONENT
    ]);

    // Fractions of the shortest rotation arc
    static START_FACTOR    = 0;
    static QUARTER_FACTOR  = 0.25;
    static MIDPOINT_FACTOR = 0.5;
    static END_FACTOR      = 1;

    // A quarter of a half turn corresponds to a 45 degree rotation
    static HALF_TURN_X        = Object.freeze([1, 0, 0, 0]);
    static EIGHTH_TURN_X      = Object.freeze([Math.sin(Math.PI / 8), 0, 0, Math.cos(Math.PI / 8)]);
    static QUARTER_TURN_Y     = Object.freeze([0, Math.SQRT1_2, 0, Math.SQRT1_2]);
    static NEGATED_Y_ROTATION = Object.freeze([0, -3, 0, -3]);
    static EIGHTH_TURN_Y      = Object.freeze([0, Math.sin(Math.PI / 8), 0, Math.cos(Math.PI / 8)]);

    // Near identity, the dot product rounds to one but the vector part still carries the rotation
    static SMALL_ROTATION_Z = Object.freeze([0, 0, 2e-10, 1]);
    static SMALL_MIDPOINT_Z = Object.freeze([0, 0, 1e-10, 1]);

    // Invalid inputs must leave the destination unchanged
    static INVALID_NUMBERS = Object.freeze([null, '1', false, ...MATH_NON_FINITE_VALUES]);
    static OUTSIDE_FACTORS = Object.freeze([-Number.EPSILON, 1 + Number.EPSILON]);

    static components(value) {
        return [value.x, value.y, value.z, value.w];
    }

    static assertRotation(actual, expected) {
        const components = this.components(actual);

        components.forEach((value, index) => {
            TestAssertions.assertNear(value, expected[index], this.DOUBLE_TOLERANCE);
        });

        TestAssertions.assertNear(Math.hypot(...components), this.UNIT_LENGTH, this.DOUBLE_TOLERANCE);
    }
}

test("'Quaternion' should default to the identity rotation", () => {
    // Arrange
    const expected = QuaternionTestFixtures.IDENTITY;

    // Act
    const rotation = new Quaternion();

    // Assert
    assert.deepEqual(QuaternionTestFixtures.components(rotation), expected);
});

test("'Quaternion.set' should replace all components without normalizing them", () => {
    // Arrange
    const values   = QuaternionTestFixtures.COMPONENTS;
    const rotation = new Quaternion();

    // Act
    const result = rotation.set(...values);

    // Assert
    assert.equal(result, rotation);
    assert.deepEqual(QuaternionTestFixtures.components(rotation), values);
});

test("'Quaternion' should reject invalid components before changing any value", () => {
    // Arrange
    const [x, y, z, w] = QuaternionTestFixtures.IDENTITY;
    const original     = QuaternionTestFixtures.COMPONENTS;
    const rotation     = new Quaternion(...original);

    // Act & Assert
    QuaternionTestFixtures.INVALID_NUMBERS.forEach(value => {
        assert.throws(() => new Quaternion(value, y, z, w), TypeError);
        assert.throws(() => rotation.set(value, y, z, w), TypeError);
        assert.throws(() => rotation.set(x, value, z, w), TypeError);
        assert.throws(() => rotation.set(x, y, value, w), TypeError);
        assert.throws(() => rotation.set(x, y, z, value), TypeError);
        assert.deepEqual(QuaternionTestFixtures.components(rotation), original);
    });
});

test("'Quaternion.normalize' should preserve the input and reuse the supplied destination", () => {
    // Arrange
    const original = QuaternionTestFixtures.COMPONENTS;
    const input    = new Quaternion(...original);
    const output   = new Quaternion();

    // Act
    const result = Quaternion.normalize(output, input);

    // Assert
    assert.equal(result, output);
    QuaternionTestFixtures.assertRotation(result, QuaternionTestFixtures.NORMALIZED);
    assert.deepEqual(QuaternionTestFixtures.components(input), original);
});

for (const scale of QuaternionTestFixtures.EXTREME_SCALES) {
    test(`'Quaternion.normalize' should normalize components of magnitude ${scale} in place`, () => {
        // Arrange
        const input = new Quaternion(scale, -scale, scale, -scale);

        // Act
        const result = Quaternion.normalize(input, input);

        // Assert
        assert.equal(result, input);
        QuaternionTestFixtures.assertRotation(result, QuaternionTestFixtures.UNIT_DIAGONAL);
    });
}

test("'Quaternion.slerp' should cover a quarter of a half turn with differently scaled inputs", () => {
    // Arrange
    const factor = QuaternionTestFixtures.QUARTER_FACTOR;
    const start  = new Quaternion(...QuaternionTestFixtures.LARGE_IDENTITY);
    const end    = new Quaternion(...QuaternionTestFixtures.SMALL_HALF_TURN);
    const output = new Quaternion();

    // Act
    const result = Quaternion.slerp(output, start, end, factor);

    // Assert
    assert.equal(result, output);
    QuaternionTestFixtures.assertRotation(result, QuaternionTestFixtures.EIGHTH_TURN_X);
});

test("'Quaternion.slerp' should interpolate rotations around different axes in place", () => {
    // Arrange
    const factor = QuaternionTestFixtures.QUARTER_FACTOR;
    const start  = new Quaternion(...QuaternionTestFixtures.DIAGONAL);
    const end    = new Quaternion(...QuaternionTestFixtures.HALF_TURN_X);

    // Act
    const result = Quaternion.slerp(start, start, end, factor);

    // Assert
    assert.equal(result, start);
    QuaternionTestFixtures.assertRotation(result, QuaternionTestFixtures.DIAGONAL_SAMPLE);
    assert.deepEqual(QuaternionTestFixtures.components(end), QuaternionTestFixtures.HALF_TURN_X);
});

test("'Quaternion.slerp' should follow the shorter arc without negating the input in place", () => {
    // Arrange
    const factor = QuaternionTestFixtures.MIDPOINT_FACTOR;
    const start  = new Quaternion();
    const end    = new Quaternion(...QuaternionTestFixtures.NEGATED_Y_ROTATION);
    const output = new Quaternion();

    // Act
    Quaternion.slerp(output, start, end, factor);

    // Assert
    QuaternionTestFixtures.assertRotation(output, QuaternionTestFixtures.EIGHTH_TURN_Y);
    assert.deepEqual(QuaternionTestFixtures.components(start), QuaternionTestFixtures.IDENTITY);
    assert.deepEqual(QuaternionTestFixtures.components(end), QuaternionTestFixtures.NEGATED_Y_ROTATION);
});

test("'Quaternion.slerp' should preserve the sign of the selected arc at both endpoints", () => {
    // Arrange
    const start = new Quaternion();
    const end   = new Quaternion(...QuaternionTestFixtures.NEGATED_Y_ROTATION);
    const first = new Quaternion();
    const last  = new Quaternion();

    // Act
    Quaternion.slerp(first, start, end, QuaternionTestFixtures.START_FACTOR);
    Quaternion.slerp(last, start, end, QuaternionTestFixtures.END_FACTOR);

    // Assert
    QuaternionTestFixtures.assertRotation(first, QuaternionTestFixtures.IDENTITY);
    QuaternionTestFixtures.assertRotation(last, QuaternionTestFixtures.QUARTER_TURN_Y);
});

test("'Quaternion.slerp' should preserve a small rotation when the cosine rounds to one", () => {
    // Arrange
    const factor = QuaternionTestFixtures.MIDPOINT_FACTOR;
    const start  = new Quaternion();
    const end    = new Quaternion(...QuaternionTestFixtures.SMALL_ROTATION_Z);

    // Act
    const result = Quaternion.slerp(end, start, end, factor);

    // Assert
    assert.equal(result, end);
    QuaternionTestFixtures.assertRotation(end, QuaternionTestFixtures.SMALL_MIDPOINT_Z);
    assert.deepEqual(QuaternionTestFixtures.components(start), QuaternionTestFixtures.IDENTITY);
});

test("'Quaternion.slerp' should preserve a rotation when its two representations have opposite signs", () => {
    // Arrange
    const factor   = QuaternionTestFixtures.MIDPOINT_FACTOR;
    const values   = QuaternionTestFixtures.COMPONENTS;
    const opposite = values.map(value => -value);
    const start    = new Quaternion(...values);
    const end      = new Quaternion(...opposite);

    // Act
    const result = Quaternion.slerp(start, start, end, factor);

    // Assert
    assert.equal(result, start);
    QuaternionTestFixtures.assertRotation(start, QuaternionTestFixtures.NORMALIZED);
    assert.deepEqual(QuaternionTestFixtures.components(end), opposite);
});

test("'Quaternion.slerp' should allow a single object for both inputs and the destination", () => {
    // Arrange
    const rotation = new Quaternion(...QuaternionTestFixtures.COMPONENTS);
    const factor   = QuaternionTestFixtures.QUARTER_FACTOR;

    // Act
    const result = Quaternion.slerp(rotation, rotation, rotation, factor);

    // Assert
    assert.equal(result, rotation);
    QuaternionTestFixtures.assertRotation(result, QuaternionTestFixtures.NORMALIZED);
});

test("'Quaternion' should reject zero-length rotations even at interpolation endpoints", () => {
    // Arrange
    const first    = QuaternionTestFixtures.START_FACTOR;
    const last     = QuaternionTestFixtures.END_FACTOR;
    const original = QuaternionTestFixtures.COMPONENTS;
    const output   = new Quaternion(...original);
    const start    = new Quaternion();
    const zero     = new Quaternion(...QuaternionTestFixtures.ZERO);

    // Act & Assert
    assert.throws(() => Quaternion.normalize(output, zero), RangeError);
    assert.throws(() => Quaternion.slerp(output, start, zero, first), RangeError);
    assert.throws(() => Quaternion.slerp(output, zero, start, last), RangeError);
    assert.deepEqual(QuaternionTestFixtures.components(output), original);
});

test("'Quaternion' should require quaternion instances for every input and destination", () => {
    // Arrange
    const invalid  = QuaternionTestFixtures.IDENTITY;
    const factor   = QuaternionTestFixtures.MIDPOINT_FACTOR;
    const original = QuaternionTestFixtures.COMPONENTS;
    const output   = new Quaternion(...original);
    const input    = new Quaternion();

    // Act & Assert
    assert.throws(() => Quaternion.normalize(invalid, input), TypeError);
    assert.throws(() => Quaternion.normalize(output, invalid), TypeError);
    assert.throws(() => Quaternion.slerp(invalid, input, input, factor), TypeError);
    assert.throws(() => Quaternion.slerp(output, invalid, input, factor), TypeError);
    assert.throws(() => Quaternion.slerp(output, input, invalid, factor), TypeError);
    assert.deepEqual(QuaternionTestFixtures.components(output), original);
});

test("'Quaternion.slerp' should reject invalid factors before overwriting an input", () => {
    // Arrange
    const original = QuaternionTestFixtures.COMPONENTS;
    const start    = new Quaternion(...original);
    const end      = new Quaternion(...QuaternionTestFixtures.HALF_TURN_X);

    // Act & Assert
    QuaternionTestFixtures.INVALID_NUMBERS.forEach(factor => {
        assert.throws(() => Quaternion.slerp(start, start, end, factor), TypeError);
        assert.deepEqual(QuaternionTestFixtures.components(start), original);
    });

    // Finite values just outside the interval violate the range contract
    QuaternionTestFixtures.OUTSIDE_FACTORS.forEach(factor => {
        assert.throws(() => Quaternion.slerp(start, start, end, factor), RangeError);
        assert.deepEqual(QuaternionTestFixtures.components(start), original);
    });
});
