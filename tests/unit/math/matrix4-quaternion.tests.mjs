import test                       from 'node:test';
import assert                     from 'node:assert/strict';
import { Matrix4 }                from '../../../core/math/matrix4.js';
import { Quaternion }             from '../../../core/math/quaternion.js';
import { TestAssertions }         from '../../helpers/test-assertions.mjs';
import { MATH_NON_FINITE_VALUES } from '../../test-constants/math.js';

class Matrix4QuaternionTestFixtures {

    // Distinct translation and signed scale values expose column order mistakes
    static TRANSLATION = Object.freeze([3, -4, 5]);
    static SCALE       = Object.freeze([2, -3, 4]);
    static FLAT_SCALE  = Object.freeze([2, 0, 4]);
    static ZERO        = Object.freeze([0, 0, 0, 0]);

    // A positive quarter turn around each axis in the existing Euler convention
    static NO_TURN      = 0;
    static QUARTER_TURN = Math.PI / 2;
    static AXES         = Object.freeze(['X', 'Y', 'Z']);
    static ROTATIONS    = Object.freeze([
        Object.freeze([1, 0, 0, 1]),
        Object.freeze([0, 1, 0, 1]),
        Object.freeze([0, 0, 1, 1])
    ]);

    // A 120 degree turn around (1, 1, 1) maps X to Y, Y to Z and Z to X
    static CYCLIC_ROTATION = Object.freeze([1, 1, 1, 1]);
    static CYCLIC_EULER    = Object.freeze([this.QUARTER_TURN, 0, this.QUARTER_TURN]);
    static MAGNITUDES      = Object.freeze([Number.MIN_VALUE, -Number.MAX_VALUE]);

    // Independent column-major references for identity and cyclic rotations
    static IDENTITY_TRS = Object.freeze([
        2,  0, 0, 0,
        0, -3, 0, 0,
        0,  0, 4, 0,
        3, -4, 5, 1
    ]);

    static CYCLIC_TRS = Object.freeze([
        0,  2,  0, 0,
        0,  0, -3, 0,
        4,  0,  0, 0,
        3, -4,  5, 1
    ]);

    // Unequal components distinguish all cross terms in the rotation matrix
    static MIXED_ROTATION = Object.freeze([1, 2, 3, 4]);
    static MIXED_SCALE    = Object.freeze([15, 30, -15]);
    static MIXED_TRS      = Object.freeze([
        2,   14,  -5, 0,
        -20, 10,  20, 0,
        -11, -2, -10, 0,
        3,   -4,   5, 1
    ]);

    // Invalid inputs and a recognizable initial buffer for atomic failure checks
    static BUFFER_FILL      = 17;
    static INVALID_VALUES   = Object.freeze([null, '1', ...MATH_NON_FINITE_VALUES]);
    static OVERFLOW         = Number.MAX_VALUE;
    static LAST_SCALE_INDEX = -1;
    static OUTPUT_LENGTH    = this.IDENTITY_TRS.length;
    static SHORT_LENGTH     = this.OUTPUT_LENGTH - 1;

    static createOutput() {
        return new Float32Array(this.OUTPUT_LENGTH).fill(this.BUFFER_FILL);
    }

    static compose(out, rotation) {
        return Matrix4.writeQuaternionTransformationTo(out, ...this.TRANSLATION, rotation, ...this.SCALE);
    }
}

test("'Matrix4.writeQuaternionTransformationTo' should overwrite the full buffer and return it", () => {
    // Arrange
    const output   = Matrix4QuaternionTestFixtures.createOutput();
    const rotation = new Quaternion();
    const expected = new Float32Array(Matrix4QuaternionTestFixtures.IDENTITY_TRS);

    // Act
    const result = Matrix4QuaternionTestFixtures.compose(output, rotation);

    // Assert
    assert.equal(result, output);
    TestAssertions.assertFloat32ArrayApproximatelyEquals(output, expected);
});

for (const [index, axis] of Matrix4QuaternionTestFixtures.AXES.entries()) {
    test(`'Matrix4.writeQuaternionTransformationTo' should match a positive Euler turn around ${axis}`, () => {
        // Arrange
        const translation = Matrix4QuaternionTestFixtures.TRANSLATION;
        const scale       = Matrix4QuaternionTestFixtures.SCALE;
        const rotation    = new Quaternion(...Matrix4QuaternionTestFixtures.ROTATIONS[index]);

        const angles = Matrix4QuaternionTestFixtures.AXES.map(name =>
            name === axis
                ? Matrix4QuaternionTestFixtures.QUARTER_TURN
                : Matrix4QuaternionTestFixtures.NO_TURN
        );

        const expected = Matrix4QuaternionTestFixtures.createOutput();
        const actual   = Matrix4QuaternionTestFixtures.createOutput();

        // Use the existing Euler path as a reference for handedness
        Matrix4.writeTransformationTo(expected, ...translation, ...angles, ...scale);

        // Act
        Matrix4QuaternionTestFixtures.compose(actual, rotation);

        // Assert
        TestAssertions.assertFloat32ArrayApproximatelyEquals(actual, expected);
    });
}

for (const magnitude of Matrix4QuaternionTestFixtures.MAGNITUDES) {
    test(`'Matrix4.writeQuaternionTransformationTo' should preserve the rotation for a multiplier of ${magnitude}`, () => {
        // Arrange
        const components = Matrix4QuaternionTestFixtures.CYCLIC_ROTATION.map(value => value * magnitude);
        const rotation   = new Quaternion(...components);
        const output     = Matrix4QuaternionTestFixtures.createOutput();
        const expected   = new Float32Array(Matrix4QuaternionTestFixtures.CYCLIC_TRS);

        // Act
        Matrix4QuaternionTestFixtures.compose(output, rotation);

        // Assert
        TestAssertions.assertFloat32ArrayApproximatelyEquals(output, expected);
        assert.deepEqual([rotation.x, rotation.y, rotation.z, rotation.w], components);
    });
}

test("'Matrix4.writeQuaternionTransformationTo' should match combined Euler rotations with a collapsed axis", () => {
    // Arrange
    const translation = Matrix4QuaternionTestFixtures.TRANSLATION;
    const angles      = Matrix4QuaternionTestFixtures.CYCLIC_EULER;
    const scale       = Matrix4QuaternionTestFixtures.FLAT_SCALE;
    const rotation    = new Quaternion(...Matrix4QuaternionTestFixtures.CYCLIC_ROTATION);
    const expected    = Matrix4QuaternionTestFixtures.createOutput();
    const actual      = Matrix4QuaternionTestFixtures.createOutput();

    // Compose the equivalent X and Z turns before comparing the two paths
    Matrix4.writeTransformationTo(expected, ...translation, ...angles, ...scale);

    // Act
    Matrix4.writeQuaternionTransformationTo(actual, ...translation, rotation, ...scale);

    // Assert
    TestAssertions.assertFloat32ArrayApproximatelyEquals(actual, expected);
});

test("'Matrix4.writeQuaternionTransformationTo' should reject an invalid destination", () => {
    // Arrange
    const rotation  = new Quaternion();
    const wrongType = new Float64Array(Matrix4QuaternionTestFixtures.OUTPUT_LENGTH);
    const tooShort  = new Float32Array(Matrix4QuaternionTestFixtures.SHORT_LENGTH);

    // Act & Assert
    assert.throws(() => Matrix4QuaternionTestFixtures.compose(wrongType, rotation), TypeError);
    assert.throws(() => Matrix4QuaternionTestFixtures.compose(tooShort, rotation), TypeError);
});

test("'Matrix4.writeQuaternionTransformationTo' should reject invalid rotations before changing the output", () => {
    // Arrange
    const invalid  = Matrix4QuaternionTestFixtures.CYCLIC_ROTATION;
    const output   = Matrix4QuaternionTestFixtures.createOutput();
    const original = output.slice();
    const zero     = new Quaternion(...Matrix4QuaternionTestFixtures.ZERO);

    // Act & Assert
    assert.throws(() => Matrix4QuaternionTestFixtures.compose(output, invalid), TypeError);
    assert.throws(() => Matrix4QuaternionTestFixtures.compose(output, zero), RangeError);
    assert.deepEqual(output, original);
});

test("'Matrix4.writeQuaternionTransformationTo' should apply a mixed rotation after local scaling", () => {
    // Arrange
    const scale       = Matrix4QuaternionTestFixtures.MIXED_SCALE;
    const translation = Matrix4QuaternionTestFixtures.TRANSLATION;
    const rotation    = new Quaternion(...Matrix4QuaternionTestFixtures.MIXED_ROTATION);
    const expected    = new Float32Array(Matrix4QuaternionTestFixtures.MIXED_TRS);
    const output      = Matrix4QuaternionTestFixtures.createOutput();

    // Act
    Matrix4.writeQuaternionTransformationTo(output, ...translation, rotation, ...scale);

    // Assert
    assert.deepEqual(output, expected);
});

for (const component of ['x', 'y', 'z', 'w']) {
    test(`'Matrix4.writeQuaternionTransformationTo' should reject a non-finite ${component} getter`, () => {
        // Arrange
        const output   = Matrix4QuaternionTestFixtures.createOutput();
        const original = output.slice();
        const rotation = new Quaternion();

        // A custom getter can bypass the validation performed by Quaternion.set
        Object.defineProperty(rotation, component, { get: () => Number.NaN });

        // Act & Assert
        assert.throws(() => Matrix4QuaternionTestFixtures.compose(output, rotation), TypeError);
        assert.deepEqual(output, original);
    });
}

test("'Matrix4.writeQuaternionTransformationTo' should reject invalid translation and scale without writing", () => {
    // Arrange
    const overflow    = Matrix4QuaternionTestFixtures.OVERFLOW;
    const translation = Matrix4QuaternionTestFixtures.TRANSLATION;
    const scale       = Matrix4QuaternionTestFixtures.SCALE;
    const output      = Matrix4QuaternionTestFixtures.createOutput();
    const original    = output.slice();
    const rotation    = new Quaternion();

    // Act & Assert
    Matrix4QuaternionTestFixtures.INVALID_VALUES.forEach(value => {
        // Exercise every translation and scale component separately
        for (const index of translation.keys()) {
            const invalidPosition = translation.with(index, value);
            const invalidScale    = scale.with(index, value);

            assert.throws(() => Matrix4.writeQuaternionTransformationTo(
                output, ...invalidPosition, rotation, ...scale
            ), TypeError);

            assert.throws(() => Matrix4.writeQuaternionTransformationTo(
                output, ...translation, rotation, ...invalidScale
            ), TypeError);

            assert.deepEqual(output, original);
        }
    });

    // Finite JavaScript numbers can still overflow the destination buffer
    assert.throws(() => Matrix4.writeQuaternionTransformationTo(
        output, ...translation, rotation, ...scale.with(Matrix4QuaternionTestFixtures.LAST_SCALE_INDEX, overflow)
    ), RangeError);

    assert.deepEqual(output, original);
});
