import test               from 'node:test';
import assert             from 'node:assert/strict';
import { Quaternion }     from '../../../core/math/quaternion.js';
import { Vector3 }        from '../../../core/math/vector3.js';
import { Camera }         from '../../../core/scene/camera.js';
import { Object3D }       from '../../../core/scene/object3d.js';
import { TestAssertions } from '../../helpers/test-assertions.mjs';

class Object3DQuaternionTestFixtures {
    // Local transforms for a quarter turn around Z with a reflected scale
    static UNIT_COMPONENT = 1 / Math.sqrt(2);
    static ZERO           = 0;
    static OFFSET         = 1;
    static POSITION       = Object.freeze([2, 3, 4]);
    static SCALE          = Object.freeze([2, 1, -1]);
    static TURN           = Object.freeze([0, 0, 1, 1]);
    static REVERSE_TURN   = Object.freeze([0, 0, 1, -1]);
    static IDENTITY       = Object.freeze([0, 0, 0, 1]);
    static INVALID        = Object.freeze([0, 0, 0, 0]);

    /* eslint-disable indent */

    // Expected column-major matrices computed independently of 'Matrix4'
    static WORLD = Object.freeze([
         0, 2,  0, 0,
        -1, 0,  0, 0,
         0, 0, -1, 0,
         2, 3,  4, 1
    ]);

    static DESCENDANT = Object.freeze([
         0, 2,  0, 0,
        -1, 0,  0, 0,
         0, 0, -1, 0,
         1, 5,  4, 1
    ]);

    static VIEW = Object.freeze([
           0, -1,  0, 0,
         0.5,  0,  0, 0,
           0,  0, -1, 0,
        -1.5,  2,  4, 1
    ]);

    static REVERSE_VIEW = Object.freeze([
           0,  1,  0, 0,
        -0.5,  0,  0, 0,
           0,  0, -1, 0,
         1.5, -2,  4, 1
    ]);

    /* eslint-enable indent */
}

test("'Object3D' should propagate quaternion rotation through cached descendants", () => {
    // Arrange
    const parent = new Object3D();
    const child  = new Object3D();
    const leaf   = new Object3D();
    const input  = new Quaternion(...Object3DQuaternionTestFixtures.TURN);
    const output = new Quaternion();
    const matrix = leaf.worldMatrix;

    // Set the initial position and scale of the parent
    parent.position.set(...Object3DQuaternionTestFixtures.POSITION);
    parent.scale.set(...Object3DQuaternionTestFixtures.SCALE);

    // Offset the descendants along different local axes
    child.position.x = Object3DQuaternionTestFixtures.OFFSET;
    leaf.position.y  = Object3DQuaternionTestFixtures.OFFSET;

    // Build and cache the hierarchy before changing the parent rotation
    parent.add(child);
    child.add(leaf);
    parent.updateWorldMatrix(null);

    // Act
    const owner          = parent.setQuaternion(input);
    const copied         = parent.copyQuaternionTo(output);
    const { x, y, z, w } = output;

    // Reuse both caller-owned quaternions before evaluating the transform
    input.set(...Object3DQuaternionTestFixtures.IDENTITY);
    output.set(...Object3DQuaternionTestFixtures.IDENTITY);
    parent.updateWorldMatrix(null);

    // Assert
    assert.equal(owner, parent);
    assert.equal(copied, output);

    assert.equal(x, Object3DQuaternionTestFixtures.ZERO);
    assert.equal(y, Object3DQuaternionTestFixtures.ZERO);
    assert.equal(z, Object3DQuaternionTestFixtures.UNIT_COMPONENT);
    assert.equal(w, Object3DQuaternionTestFixtures.UNIT_COMPONENT);

    assert.equal(leaf.worldMatrix, matrix);
    TestAssertions.assertFloat32ArrayApproximatelyEquals(parent.worldMatrix, new Float32Array(Object3DQuaternionTestFixtures.WORLD));
    TestAssertions.assertFloat32ArrayApproximatelyEquals(matrix, new Float32Array(Object3DQuaternionTestFixtures.DESCENDANT));
});

test("'Object3D' should preserve the active rotation after rejected writes", () => {
    // Arrange
    const object  = new Object3D();
    const input   = new Quaternion(...Object3DQuaternionTestFixtures.TURN);
    const invalid = new Quaternion(...Object3DQuaternionTestFixtures.INVALID);
    const output  = new Quaternion();

    // Act & Assert
    assert.throws(() => object.setQuaternion(invalid), RangeError);
    assert.equal(object.copyQuaternionTo(output), null);
    assert.throws(() => object.copyQuaternionTo(null), TypeError);

    // A failed replacement must leave the previous quaternion usable
    object.setQuaternion(input);
    assert.throws(() => object.setQuaternion(null), TypeError);
    assert.throws(() => object.setQuaternion(invalid), RangeError);
    assert.throws(() => object.rotation.set(Number.NaN, input.y, input.z), TypeError);

    assert.equal(object.copyQuaternionTo(output), output);
    assert.equal(output.z, Object3DQuaternionTestFixtures.UNIT_COMPONENT);
    assert.equal(output.w, Object3DQuaternionTestFixtures.UNIT_COMPONENT);
});

test("'Object3D' should reuse the stored Euler angles on an explicit write", () => {
    // Arrange
    const changes = [];
    const object  = new Object3D();
    const angles  = object.rotation;
    const input   = new Quaternion(...Object3DQuaternionTestFixtures.TURN);
    const output  = new Quaternion();

    // Keep an external listener without replacing the owner's dirty tracking
    angles.setOnChange(() => changes.push(angles.x));
    angles.x = Object3DQuaternionTestFixtures.OFFSET;
    object.updateWorldMatrix(null);

    // Capture the original world matrix for comparison after returning to Euler rotation
    const expected = object.worldMatrix.slice();

    // Act
    object.setQuaternion(input);
    object.updateWorldMatrix(null);

    // Capture the active quaternion before switching back to Euler rotation
    const active = object.copyQuaternionTo(output);

    // Reassign the same angles through the original vector reference
    angles.set(angles.x, angles.y, angles.z);
    object.updateWorldMatrix(null);

    // Capture the inactive quaternion state and repeat the unchanged Euler assignment
    const inactive = object.copyQuaternionTo(output);
    angles.set(angles.x, angles.y, angles.z);

    // Assert
    assert.equal(object.rotation, angles);
    assert.equal(active, output);
    assert.equal(inactive, null);
    assert.equal(output.z, Object3DQuaternionTestFixtures.UNIT_COMPONENT);
    assert.deepEqual(changes, [Object3DQuaternionTestFixtures.OFFSET]);
    assert.deepEqual(object.worldMatrix, expected);
});

for (const axis of ['x', 'y', 'z']) {
    test(`'Object3D.rotation.${axis}' should select Euler rotation even on an unchanged write`, () => {
        // Arrange
        const object = new Object3D();
        const input  = new Quaternion(...Object3DQuaternionTestFixtures.TURN);
        const output = new Quaternion();

        // Cache the quaternion transform before resetting a single angle
        object.setQuaternion(input);
        object.updateWorldMatrix(null);

        // Act
        object.rotation[axis] = Object3DQuaternionTestFixtures.ZERO;
        object.updateWorldMatrix(null);

        // Assert
        assert.equal(object.copyQuaternionTo(output), null);
        TestAssertions.assertFloat32ArrayApproximatelyEquals(object.worldMatrix, new Object3D().worldMatrix);
    });
}

test("'Vector3.createZero' should reject an invalid write listener", () => {
    // Arrange
    const invalid = {};

    // Act & Assert
    assert.throws(() => Vector3.createZero(null, invalid), TypeError);
});

test("'Object3D' should update later siblings after correcting an invalid quaternion transform", () => {
    // Arrange
    const parent  = new Object3D();
    const child   = new Object3D();
    const sibling = new Object3D();

    // Cache both children so only a parent change can invalidate the sibling
    parent.add(child);
    parent.add(sibling);
    parent.updateWorldMatrix(null);

    // Move the parent and force the first child's quaternion transform to exceed the 'Float32' range
    parent.position.x = Object3DQuaternionTestFixtures.OFFSET;
    child.setQuaternion(new Quaternion());
    child.scale.x = Number.MAX_VALUE;

    // Act & Assert
    assert.throws(() => parent.updateWorldMatrix(null), RangeError);

    // Retry the same parent transform after fixing only the first child
    child.scale.x = Object3DQuaternionTestFixtures.OFFSET;
    parent.updateWorldMatrix(null);

    TestAssertions.assertFloat32ArrayApproximatelyEquals(sibling.worldMatrix, parent.worldMatrix);
});

test("'Camera' should invalidate the cached view when only the quaternion scalar changes", () => {
    // Arrange
    const camera   = new Camera();
    const rotation = new Quaternion(...Object3DQuaternionTestFixtures.TURN);

    // Include translation and nonuniform scale to distinguish the inverse transform
    camera.position.set(...Object3DQuaternionTestFixtures.POSITION);
    camera.scale.set(...Object3DQuaternionTestFixtures.SCALE);

    // Preserve the cached view matrix reference and its initial Euler transform
    const view    = camera.getViewMatrix();
    const initial = view.slice();

    // Act
    camera.setQuaternion(rotation);
    const first = camera.getViewMatrix().slice();

    // Reuse the same input for a turn in the opposite direction
    rotation.set(...Object3DQuaternionTestFixtures.REVERSE_TURN);
    camera.setQuaternion(rotation);

    // Capture the updated view matrix after changing only the quaternion scalar
    const second = camera.getViewMatrix().slice();

    // Return to the original Euler angles without updating the scene graph
    const zero = Object3DQuaternionTestFixtures.ZERO;
    camera.rotation.set(zero, zero, zero);

    // Retrieve the cached view matrix after returning to Euler rotation
    const restored = camera.getViewMatrix();

    // Assert
    TestAssertions.assertFloat32ArrayApproximatelyEquals(first, new Float32Array(Object3DQuaternionTestFixtures.VIEW));
    TestAssertions.assertFloat32ArrayApproximatelyEquals(second, new Float32Array(Object3DQuaternionTestFixtures.REVERSE_VIEW));
    assert.equal(restored, view);
    assert.deepEqual(restored, initial);
});
