import { MATH_COMMON_VALUES } from '../constants/math.js';

/**
 * A quaternion represents a rotation in 3D space.
 * Supports smooth interpolation between orientations using SLERP.
 *
 * Components are stored in (x, y, z, w) order, with the scalar component last.
 * Normalization and interpolation require nonzero input quaternions.
 */
export class Quaternion {

    /**
     * X component of the vector part.
     *
     * @type {number}
     * @private
     */
    #x;

    /**
     * Y component of the vector part.
     *
     * @type {number}
     * @private
     */
    #y;

    /**
     * Z component of the vector part.
     *
     * @type {number}
     * @private
     */
    #z;

    /**
     * Scalar part of the quaternion.
     *
     * @type {number}
     * @private
     */
    #w;

    /**
     * Creates the identity rotation when no components are supplied.
     *
     * @param {number} [x = 0] - X component.
     * @param {number} [y = 0] - Y component.
     * @param {number} [z = 0] - Z component.
     * @param {number} [w = 1] - Scalar component.
     * @throws {TypeError}     - When any component is not a finite number.
     */
    constructor(
        x = MATH_COMMON_VALUES.ZERO,
        y = MATH_COMMON_VALUES.ZERO,
        z = MATH_COMMON_VALUES.ZERO,
        w = MATH_COMMON_VALUES.UNIT
    ) {
        this.#setComponents(x, y, z, w);
    }

    /**
     * @returns {number} - X component.
     */
    get x() {
        return this.#x;
    }

    /**
     * @returns {number} - Y component.
     */
    get y() {
        return this.#y;
    }

    /**
     * @returns {number} - Z component.
     */
    get z() {
        return this.#z;
    }

    /**
     * @returns {number} - Scalar component.
     */
    get w() {
        return this.#w;
    }

    /**
     * Replaces all four components after validating the complete input.
     *
     * @param {number} x     - X component.
     * @param {number} y     - Y component.
     * @param {number} z     - Z component.
     * @param {number} w     - Scalar component.
     * @returns {Quaternion} - This quaternion.
     * @throws {TypeError}   - When any component is not a finite number.
     */
    set(x, y, z, w) {
        return this.#setComponents(x, y, z, w);
    }

    /**
     * Writes a unit quaternion with the same direction as the input.
     *
     * @param {Quaternion} out   - Destination, which may be the input itself.
     * @param {Quaternion} input - Quaternion to normalize.
     * @returns {Quaternion}     - The supplied destination.
     * @throws {TypeError}       - When either argument is not a quaternion.
     * @throws {RangeError}      - When the input has zero length.
     */
    static normalize(out, input) {
        Quaternion.#assertQuaternion(out, 'out');
        Quaternion.#assertQuaternion(input, 'input');

        const scale = input.#getScale();
        return out.#writeUnit(input.#x / scale, input.#y / scale, input.#z / scale, input.#w / scale);
    }

    /**
     * Interpolates between two rotations at constant angular speed.
     * Both inputs are normalized internally.
     * The end quaternion may be negated to follow the shortest arc.
     *
     * @param {Quaternion} out   - Destination, which may be either input.
     * @param {Quaternion} start - Initial rotation.
     * @param {Quaternion} end   - Final rotation.
     * @param {number} factor    - Fraction of the arc in the inclusive range [0, 1].
     * @returns {Quaternion}     - The supplied destination with unit length.
     * @throws {TypeError}       - When a quaternion is invalid or the factor is not a finite number.
     * @throws {RangeError}      - When an input has zero length or the factor is outside the range.
     */
    static slerp(out, start, end, factor) {
        Quaternion.#assertQuaternion(out, 'out');
        Quaternion.#assertQuaternion(start, 'start');
        Quaternion.#assertQuaternion(end, 'end');

        if (!Number.isFinite(factor)) {
            throw new TypeError('`Quaternion.slerp` expects a finite interpolation factor.');
        }

        if (factor < MATH_COMMON_VALUES.ZERO || factor > MATH_COMMON_VALUES.UNIT) {
            throw new RangeError('`Quaternion.slerp` expects an interpolation factor between 0 and 1.');
        }

        // Scale each input independently before measuring its length
        const startScale = start.#getScale();
        const endScale   = end.#getScale();

        // Rescale both quaternions to prevent overflow and underflow during length calculations
        const startX = start.#x / startScale;
        const startY = start.#y / startScale;
        const startZ = start.#z / startScale;
        const startW = start.#w / startScale;
        const endX   = end.#x / endScale;
        const endY   = end.#y / endScale;
        const endZ   = end.#z / endScale;
        const endW   = end.#w / endScale;

        /*
         * Compute the cosine of the angle along the shortest arc using the normalized dot product.
         *
         * The resulting formula is:
         * 'cos(theta) = |dot(start, end)| / (|start| * |end|)'
         *
         * The absolute value accounts for equivalent rotations represented by 'q' and '-q'.
         */
        const startLength = Math.hypot(startX, startY, startZ, startW);
        const endLength   = Math.hypot(endX, endY, endZ, endW);
        const dot         = (startX * endX) + (startY * endY) + (startZ * endZ) + (startW * endW);
        const cosine      = Math.abs(dot) / (startLength * endLength);

        // Keep linear weights when rounding makes the two directions indistinguishable
        let startWeight = MATH_COMMON_VALUES.UNIT - factor;
        let endWeight   = factor;

        // Compute spherical interpolation weights for both quaternions
        if (cosine < MATH_COMMON_VALUES.UNIT) {
            const angle = Math.acos(cosine);
            const sine  = Math.sin(angle);
            startWeight = Math.sin(startWeight * angle) / sine;
            endWeight   = Math.sin(endWeight * angle) / sine;
        }

        // Negating the end quaternion selects the shorter arc without changing the input
        startWeight /= startLength;
        endWeight   /= (dot < MATH_COMMON_VALUES.ZERO ? -endLength : endLength);

        // Combine the weighted quaternion components and normalize the result
        return out.#writeUnit(
            (startWeight * startX) + (endWeight * endX),
            (startWeight * startY) + (endWeight * endY),
            (startWeight * startZ) + (endWeight * endZ),
            (startWeight * startW) + (endWeight * endW)
        );
    }

    /**
     * Checks a quaternion argument before reading or writing its components.
     *
     * @param {*} value     - Supplied argument.
     * @param {string} name - Argument name used in the error message.
     * @throws {TypeError}  - When the argument is not a quaternion.
     * @private
     */
    static #assertQuaternion(value, name) {
        if (!(value instanceof Quaternion)) {
            throw new TypeError(`Expected '${name}' to be a Quaternion instance.`);
        }
    }

    /**
     * Shares component validation between construction and subsequent updates.
     *
     * @param {number} x     - X component.
     * @param {number} y     - Y component.
     * @param {number} z     - Z component.
     * @param {number} w     - Scalar component.
     * @returns {Quaternion} - This quaternion.
     * @throws {TypeError}   - When any component is not a finite number.
     * @private
     */
    #setComponents(x, y, z, w) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)) {
            throw new TypeError('Quaternion components must be finite numbers.');
        }

        this.#x = x;
        this.#y = y;
        this.#z = z;
        this.#w = w;
        return this;
    }

    /**
     * Finds a divisor that keeps the largest component at unit magnitude.
     * Direct division also works when the reciprocal of the divisor would overflow.
     *
     * @returns {number}    - Largest absolute component.
     * @throws {RangeError} - When all components are zero.
     * @private
     */
    #getScale() {
        const scale = Math.max(Math.abs(this.#x), Math.abs(this.#y), Math.abs(this.#z), Math.abs(this.#w));

        if (scale === MATH_COMMON_VALUES.ZERO) {
            throw new RangeError('A zero-length quaternion cannot represent a rotation.');
        }

        return scale;
    }

    /**
     * Normalizes the supplied components and stores them in this quaternion.
     *
     * @param {number} x     - X component.
     * @param {number} y     - Y component.
     * @param {number} z     - Z component.
     * @param {number} w     - Scalar component.
     * @returns {Quaternion} - This quaternion with unit length.
     * @private
     */
    #writeUnit(x, y, z, w) {
        // Compute the Euclidean length of the quaternion
        const length = Math.hypot(x, y, z, w);

        this.#x = x / length;
        this.#y = y / length;
        this.#z = z / length;
        this.#w = w / length;
        return this;
    }
}
