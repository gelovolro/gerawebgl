import test                                from 'node:test';
import assert                              from 'node:assert/strict';
import { Geometry }                        from '../../../core/geometry/geometry.js';
import { GeometryTestFixtures }            from '../../helpers/geometry-test-fixtures.mjs';
import { withFakeBrowserWebGLEnvironment } from '../../helpers/fake-browser-webgl-environment.mjs';
import { SUPPORTED_PRIMITIVES }            from '../../../core/constants/geometry.js';

class GeometryValidationTestFixtures {
    static createArguments() {
        return [
            new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
            null,
            new Uint16Array([0, 1, 2]),
            new Uint16Array([0, 1]),
            null,
            null,
            null
        ];
    }

    static createInvalidArguments() {
        return [
            {
                index   : 0,
                value   : [],
                message : 'Geometry expects positions as Float32Array.'
            },

            {
                index   : 1,
                value   : [],
                message : 'Geometry expects colors as Float32Array or null.'
            },

            {
                index   : 2,
                value   : [],
                message : 'Geometry expects indices as Uint16Array or Uint32Array.'
            },

            {
                index   : 3,
                value   : [],
                message : 'Geometry expects indices as Uint16Array or Uint32Array.'
            },

            {
                index   : 4,
                value   : [],
                message : 'Geometry expects uvs as Float32Array or null.'
            },

            {
                index   : 5,
                value   : [],
                message : 'Geometry expects normals as Float32Array or null.'
            },

            {
                index   : 6,
                value   : [],
                message : 'Geometry expects options as a plain object or null.'
            },

            {
                index   : 6,
                value   : 'options',
                message : 'Geometry expects options as a plain object or null.'
            },

            {
                index   : 6,
                value   : { solidPrimitive: 1 },
                message : 'Geometry expects the primitive options to use known primitive constants.'
            },

            {
                index   : 6,
                value   : { wireframePrimitive: 'unknown' },
                message : 'Geometry expects the primitive options to use known primitive constants.'
            }
        ];
    }

    static createInvalidLengths() {
        return [
            {
                index   : 0,
                value   : new Float32Array(2),
                message : 'Geometry positions length must be a multiple of POSITION_COMPONENT_COUNT.'
            },

            {
                index   : 1,
                value   : new Float32Array(2),
                message : 'Geometry colors length must be a multiple of COLOR_COMPONENT_COUNT.'
            },

            {
                index   : 1,
                value   : new Float32Array(3),
                message : 'Geometry colors vertex count must match positions vertex count.'
            },

            {
                index   : 4,
                value   : new Float32Array(1),
                message : 'Geometry uvs length must be a multiple of UV_COMPONENT_COUNT.'
            },

            {
                index   : 4,
                value   : new Float32Array(2),
                message : 'Geometry uvs vertex count must match positions vertex count.'
            },

            {
                index   : 5,
                value   : new Float32Array(2),
                message : 'Geometry normals length must be a multiple of NORMAL_COMPONENT_COUNT.'
            },

            {
                index   : 5,
                value   : new Float32Array(3),
                message : 'Geometry normals vertex count must match positions vertex count.'
            },

            {
                index   : 2,
                value   : new Uint16Array(2),
                message : 'Geometry solid indices length must be a multiple of TRIANGLE_INDEX_COMPONENT_COUNT.'
            },

            {
                index   : 3,
                value   : new Uint16Array(1),
                message : 'Geometry wireframe indices length must be a multiple of LINE_INDEX_COMPONENT_COUNT.'
            }
        ];
    }
}

test("'Geometry' should reject an invalid rendering context before creating resources", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const args          = GeometryValidationTestFixtures.createArguments();
        const expectedError = { name: 'TypeError', message: 'Geometry expects a WebGL2RenderingContext.' };

        // Act & Assert
        assert.throws(() => new Geometry(null, ...args), expectedError);
    });
});

for (const [name, createCases, errorName] of [
    ['argument types', GeometryValidationTestFixtures.createInvalidArguments, 'TypeError'],
    ['buffer lengths', GeometryValidationTestFixtures.createInvalidLengths, 'Error']
]) {
    test(`'Geometry' should reject invalid ${name} before allocating GPU buffers`, () => {
        withFakeBrowserWebGLEnvironment((environment) => {
            // Arrange
            const renderingContext = environment.createCanvas().context;
            const cases            = createCases();
            const expectedCalls    = [];
            const actualCalls      = [];
            renderingContext.createVertexArray = () => { actualCalls.push('createVertexArray'); };

            // Act & Assert
            cases.forEach(({ index, value, message }) => {
                const args          = GeometryValidationTestFixtures.createArguments();
                const expectedError = { name: errorName, message };
                args[index] = value;
                assert.throws(() => new Geometry(renderingContext, ...args), expectedError);
                assert.deepEqual(actualCalls, expectedCalls);
            });
        });
    });
}

test("'Geometry' should require at least two indices for line strips and loops", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const solidIndicesArgumentIndex     = 2;
        const primitiveOptionsArgumentIndex = 6;
        const renderingContext              = environment.createCanvas().context;
        const primitives                    = ['line_strip', 'line_loop'];
        const expectedError                 = { name: 'Error', message: 'Geometry solid indices length must be at least 2.' };

        primitives.forEach((primitive) => {
            // Also arrange
            const args                          = GeometryValidationTestFixtures.createArguments();
            args[solidIndicesArgumentIndex]     = new Uint16Array([0]);
            args[primitiveOptionsArgumentIndex] = { solidPrimitive: primitive };

            // Act & Assert
            assert.throws(() => new Geometry(renderingContext, ...args), expectedError);
        });
    });
});

test("'Geometry' should reject primitive names without an index validation rule", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const primitiveOptionsArgumentIndex = 6;
        const primitive                     = 'unsupported';
        const renderingContext              = environment.createCanvas().context;
        const args                          = GeometryValidationTestFixtures.createArguments();
        const expectedError                 = { name: 'Error', message : 'Geometry expects the primitive options to use known primitive constants.' };
        args[primitiveOptionsArgumentIndex] = { solidPrimitive: primitive };
        SUPPORTED_PRIMITIVES.add(primitive);

        try {
            // Act & Assert
            assert.throws(() => new Geometry(renderingContext, ...args), expectedError);
        } finally {
            SUPPORTED_PRIMITIVES.delete(primitive);
        }
    });
});

test("'Geometry' should report failures to allocate each GPU resource type", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const cases = [
            {
                method      : 'createVertexArray',
                failureCall : 1,
                message     : 'Failed to create vertex array object (VAO).'
            },

            {
                method      : 'createBuffer',
                failureCall : 1,
                message     : 'Failed to create ARRAY_BUFFER.'
            },

            {
                method      : 'createBuffer',
                failureCall : 2,
                message     : 'Failed to create ELEMENT_ARRAY_BUFFER.'
            }
        ];

        // Act & Assert
        cases.forEach(({ method, failureCall, message }) => {
            const renderingContext = environment.createCanvas().context;
            const args             = GeometryValidationTestFixtures.createArguments();
            const expectedError    = { name: 'Error', message };
            let callCount          = 0;

            renderingContext[method] = () => {
                callCount += 1;
                return callCount === failureCall ? null : {};
            };

            assert.throws(() => new Geometry(renderingContext, ...args), expectedError);
        });
    });
});

test("'Geometry' should preserve optional buffers, index types and resource disposal", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const args = GeometryValidationTestFixtures.createArguments();
        args[1]    = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
        args[2]    = new Uint32Array([0, 1, 2]);
        args[3]    = new Uint32Array([0, 1]);
        args[4]    = new Float32Array([0, 0, 1, 0, 0, 1]);
        args[5]    = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);

        const expectedAttributes = [[0, 3], [1, 3], [2, 2], [3, 3]];
        const expectedError      = { name: 'Error', message: 'Geometry has been disposed and can no longer be used.' };

        // Act
        const fixture = GeometryTestFixtures.createFixture(environment, Geometry, args);
        fixture.geometry.dispose();
        fixture.geometry.dispose();

        // Assert
        assert.deepEqual(fixture.attributes.map(([location, count]) => [location, count]), expectedAttributes);
        assert.deepEqual(fixture.deletedBuffers, fixture.createdBuffers);
        assert.deepEqual(fixture.deletedArrays, fixture.createdArrays);

        const operations = [
            () => fixture.geometry.bind(),
            () => fixture.geometry.bindIndexBuffer(false),
            () => fixture.geometry.getIndexCount(false),
            () => fixture.geometry.getIndexComponentType(false),
            () => fixture.geometry.getPrimitive(false),
            () => fixture.geometry.getBoundingBoxMin(),
            () => fixture.geometry.getBoundingBoxMax()
        ];

        operations.forEach((operation) => assert.throws(operation, expectedError));
    });
});

test("'Geometry' should rebuild all attributes and both index buffers from private copies", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const args = GeometryTestFixtures.createRestorationArguments();
        const [positions, colors, solid, wireframe, uvs, normals] = args;

        const expected = [positions, colors, uvs, normals, solid, wireframe].map(data => data.slice());
        const fixture  = GeometryTestFixtures.createFixture(environment, Geometry, args);
        const context  = fixture.renderingContext;
        const bindings = [];

        // Clear the original input data and recorded calls before testing resource restoration
        args.forEach(data => data.fill(GeometryTestFixtures.CLEARED_DATA_VALUE));
        fixture.uploads.length    = GeometryTestFixtures.EMPTY_RECORDS_LENGTH;
        fixture.attributes.length = GeometryTestFixtures.EMPTY_RECORDS_LENGTH;

        // Act
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);

        const uploadsBeforeBind = fixture.uploads.length;
        fixture.geometry.bind();

        context.bindBuffer = (target, buffer) => bindings.push(buffer);
        fixture.geometry.bindIndexBuffer(true);
        fixture.geometry.bindIndexBuffer(false);
        fixture.geometry.bind();
        fixture.geometry.dispose();

        const [wireframeBinding, solidBinding] = bindings;
        const [deletedArray]                   = fixture.deletedArrays;
        const [, restoredArray]                = fixture.createdArrays;
        const attributes                       = fixture.attributes.map(([index, size]) => [index, size]);

        // Assert
        assert.equal(uploadsBeforeBind, GeometryTestFixtures.EXPECTED_UPLOAD_COUNT_BEFORE_BIND);
        assert.equal(fixture.createdArrays.length, GeometryTestFixtures.EXPECTED_ARRAY_COUNT_AFTER_RESTORATION);

        assert.deepEqual(fixture.uploads.map(upload => upload.data), expected);
        assert.deepEqual(attributes, GeometryTestFixtures.EXPECTED_RESTORED_ATTRIBUTES);

        assert.equal(wireframeBinding, fixture.createdBuffers.at(GeometryTestFixtures.WIREFRAME_BUFFER_OFFSET));
        assert.equal(solidBinding, fixture.createdBuffers.at(GeometryTestFixtures.SOLID_BUFFER_OFFSET));

        assert.deepEqual(fixture.deletedBuffers, fixture.createdBuffers.slice(expected.length));
        assert.equal(deletedArray, restoredArray);
    });
});

test("'Geometry' should release a partial upload and allow a fresh attempt", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const args     = GeometryValidationTestFixtures.createArguments();
        const fixture  = GeometryTestFixtures.createFixture(environment, Geometry, args);
        const context  = fixture.renderingContext;
        const upload   = context.bufferData;
        const failure  = new Error('Index upload failed');

        // Simulate context loss and restoration before rebuilding GPU resources
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);

        // Clear recorded allocations before testing resource restoration.
        fixture.createdBuffers.length = GeometryTestFixtures.EMPTY_RECORDS_LENGTH;
        fixture.createdArrays.length  = GeometryTestFixtures.EMPTY_RECORDS_LENGTH;

        context.bufferData = (target, data, usage) => {
            if (target === context.ELEMENT_ARRAY_BUFFER) {
                throw failure;
            }

            upload(target, data, usage);
        };

        // Act & Assert
        assert.throws(() => fixture.geometry.bindIndexBuffer(true), failure);
        assert.equal(fixture.deletedBuffers.length, GeometryTestFixtures.EXPECTED_DELETED_BUFFER_COUNT);

        assert.equal(
            fixture.deletedBuffers[GeometryTestFixtures.SECOND_BUFFER_INDEX],
            fixture.createdBuffers[GeometryTestFixtures.SECOND_BUFFER_INDEX]
        );

        assert.equal(
            fixture.deletedArrays[GeometryTestFixtures.FIRST_ARRAY_INDEX],
            fixture.createdArrays[GeometryTestFixtures.FIRST_ARRAY_INDEX]
        );

        context.bufferData = upload;
        fixture.geometry.bindIndexBuffer(false);

        assert.equal(fixture.createdArrays.length, GeometryTestFixtures.EXPECTED_CREATED_ARRAY_COUNT);
        assert.equal(fixture.uploads.at(GeometryTestFixtures.LAST_UPLOAD_OFFSET).data instanceof Uint16Array, true);
    });
});

test("'Geometry' should never rebuild disposed resources after a loss", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const args    = GeometryValidationTestFixtures.createArguments();
        const fixture = GeometryTestFixtures.createFixture(environment, Geometry, args);
        const canvas  = fixture.renderingContext.canvas;

        // Act & Assert
        environment.loseContext(canvas);
        assert.throws(() => fixture.geometry.bind(), /context is lost/);
        fixture.geometry.dispose();

        environment.restoreContext(canvas);
        assert.throws(() => fixture.geometry.bind(), /disposed/);

        assert.equal(fixture.createdArrays.length, GeometryTestFixtures.EXPECTED_ARRAY_COUNT_AFTER_DISPOSAL);
        assert.deepEqual(fixture.deletedArrays, []);
        assert.deepEqual(fixture.deletedBuffers, []);
    });
});

test("'Geometry' should discard restored buffers when WebGL reports missing storage", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const args    = GeometryValidationTestFixtures.createArguments();
        const fixture = GeometryTestFixtures.createFixture(environment, Geometry, args);
        const context = fixture.renderingContext;
        context.getBufferParameter = () => GeometryTestFixtures.MISSING_BUFFER_SIZE;

        // Simulate context loss and restoration before testing buffer storage allocation failure
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);

        // Act & Assert
        assert.throws(() => fixture.geometry.bind(), /restore WebGL buffer storage/);
        assert.equal(fixture.deletedBuffers.length, GeometryTestFixtures.EXPECTED_DELETED_BUFFER_COUNT_ON_STORAGE_FAILURE);

        assert.equal(
            fixture.deletedBuffers[GeometryTestFixtures.FIRST_BUFFER_INDEX],
            fixture.createdBuffers.at(GeometryTestFixtures.LAST_ALLOCATION_OFFSET)
        );

        assert.equal(
            fixture.deletedArrays[GeometryTestFixtures.FIRST_ARRAY_INDEX],
            fixture.createdArrays.at(GeometryTestFixtures.LAST_ALLOCATION_OFFSET)
        );
    });
});
