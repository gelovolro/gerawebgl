import test                                from 'node:test';
import assert                              from 'node:assert/strict';
import { Engine }                          from '../../../core/engine/engine.js';
import { WebGLContext }                    from '../../../core/webgl-context.js';
import { Renderer }                        from '../../../core/render/renderer.js';
import { Scene }                           from '../../../core/scene/scene.js';
import { Camera }                          from '../../../core/scene/camera.js';
import { PerspectiveCamera }               from '../../../core/scene/perspective-camera.js';
import { Mesh }                            from '../../../core/scene/mesh.js';
import { VertexColorMaterial }             from '../../../core/material/vertex-color-material.js';
import { withFakeBrowserWebGLEnvironment } from '../../helpers/fake-browser-webgl-environment.mjs';
import { EngineTestFactory }               from '../../helpers/engine-test-factory.mjs';
import { MATH_NON_FINITE_VALUES }          from '../../test-constants/math.js';
import * as EngineConstants                from '../../../core/constants/engine.js';

class EngineTestFixtures {
    static NON_POSITIVE_CAMERA_Z  = Object.freeze([0, -5]);
    static FIRST_FRAME_MS         = 1000;
    static RESTARTED_FRAME_MS     = 1250;
    static INITIAL_TIME_SECONDS   = 0;
    static REQUESTS_AFTER_RESTART = 2;
    static REQUESTS_AFTER_RENDER  = 3;
    static RENDERS_AFTER_RESTART  = 1;
}

test("'Engine' constructor should reject missing or invalid canvas", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const invalidCanvasValues = [undefined, null, {}, []];

        // Act & Assert
        invalidCanvasValues.forEach((invalidCanvas) => assert.throws(() => new Engine(invalidCanvas), /expects an HTMLCanvasElement/));
    });
});

test("'Engine' constructor should reject the invalid options object", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas               = environment.createCanvas();
        const invalidOptionsValues = [null, [], 'options'];

        // Act & Assert
        invalidOptionsValues.forEach((options) => assert.throws(() => new Engine(canvas, options), /expects an options object/));
    });
});

test("'Engine' constructor should reject invalid 'fieldOfViewRadians'", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas                    = environment.createCanvas();
        const invalidFieldOfViewRadians = ['1', 0, -1];

        // Act & Assert
        invalidFieldOfViewRadians.forEach((fieldOfViewRadians) => {
            assert.throws(() => new Engine(canvas, { fieldOfViewRadians }), /fieldOfViewRadians` must be a positive number/);
        });
    });
});

test("'Engine' constructor should reject invalid 'near' and 'far'", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas         = environment.createCanvas();
        const invalidOptions = [
            { near : '0.1' },
            { far  : '100' },
            { near :  0 },
            { far  :  0 },
            { near :  2, far: 1 }
        ];

        // Act & Assert
        invalidOptions.forEach((options) => assert.throws(() => new Engine(canvas, options), /near` and `far` must be positive numbers and near < far/));
    });
});

test("'Engine' constructor should reject invalid 'initialCameraZ'", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas = environment.createCanvas();

        // Act & Assert
        assert.throws(() => new Engine(canvas, { initialCameraZ: '5' }), /initialCameraZ` must be a number/);
    });
});

for (const initialCameraZ of MATH_NON_FINITE_VALUES) {
    test(`'Engine' constructor should reject 'initialCameraZ' of ${initialCameraZ} before requesting WebGL`, () => {
        withFakeBrowserWebGLEnvironment(environment => {
            // Arrange
            const canvas   = environment.createCanvas();
            const requests = [];
            const options  = { initialCameraZ };

            canvas.getContext = type => {
                requests.push(type);
                return canvas.context;
            };

            // Act & Assert
            assert.throws(() => new Engine(canvas, options), {
                name    : 'TypeError',
                message : 'Engine option `initialCameraZ` must be a number.'
            });

            assert.deepEqual(requests, []);
        });
    });
}

for (const initialCameraZ of EngineTestFixtures.NON_POSITIVE_CAMERA_Z) {
    test(`'Engine.create' should preserve 'initialCameraZ' of ${initialCameraZ}`, () => {
        withFakeBrowserWebGLEnvironment(environment => {
            // Arrange
            const canvas  = environment.createCanvas();
            const options = { initialCameraZ };

            // Act
            const engine = Engine.create(canvas, options);

            // Assert
            assert.equal(engine.camera.position.z, initialCameraZ);
        });
    });
}

test("'Engine' constructor should reject invalid 'fitToWindow'", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas = environment.createCanvas();

        // Act & Assert
        assert.throws(() => new Engine(canvas, { fitToWindow: 'true' }), /fitToWindow` must be a boolean/);
    });
});

test("'Engine' constructor should accept valid canvas and options", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas  = environment.createCanvas();
        const options = {
            fieldOfViewRadians : Math.PI / 3,
            near               : 0.5,
            far                : 250,
            initialCameraZ     : 12,
            fitToWindow        : true
        };

        // Act
        const engine = new Engine(canvas, options);

        // Assert
        assert.ok(engine instanceof Engine);
    });
});

test("'Engine' constructor should use the default options, when the options are omitted", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas = environment.createCanvas();

        // Act
        const engine = new Engine(canvas);

        // Assert
        assert.equal(engine.camera.position.z, EngineConstants.ENGINE_CAMERA_DEFAULTS.INITIAL_CAMERA_Z);
    });
});

test("'Engine' constructor should create: context, renderer, scene and camera", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();

        // Act
        const context  = engine.context;
        const renderer = engine.renderer;
        const scene    = engine.scene;
        const camera   = engine.camera;

        // Assert
        assert.ok(context instanceof WebGLContext);
        assert.ok(renderer instanceof Renderer);
        assert.ok(scene instanceof Scene);
        assert.ok(camera instanceof Camera);
    });
});

test("'Engine' constructor should apply the custom initial camera z position", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const initialCameraZ = 7;

        // Act
        const engine = EngineTestFactory.createEngine({ initialCameraZ });

        // Assert
        assert.equal(engine.camera.position.z, initialCameraZ);
    });
});

test("'Engine' getters should return the created engine components", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();

        // Act
        const contextWrapper        = engine.context;
        const webglRenderingContext = engine.webglRenderingContext;
        const renderer              = engine.renderer;
        const scene                 = engine.scene;
        const camera                = engine.camera;

        // Assert
        assert.ok(contextWrapper instanceof WebGLContext);
        assert.ok(webglRenderingContext instanceof WebGL2RenderingContext);
        assert.equal(webglRenderingContext, contextWrapper.context);

        assert.ok(renderer instanceof Renderer);
        assert.ok(scene instanceof Scene);
        assert.ok(camera instanceof Camera);
    });
});

test("'Engine.createBoxMesh' should reject the invalid options object", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine               = EngineTestFactory.createEngine();
        const invalidOptionsValues = [null, [], 'options'];

        // Act & Assert
        invalidOptionsValues.forEach((options) => assert.throws(() => engine.createBoxMesh(options), /expects an options object/));
    });
});

test("'Engine.createBoxMesh' should reject the invalid size", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine          = EngineTestFactory.createEngine();
        const invalidBoxSizes = [0, -1, '1'];

        // Act & Assert
        invalidBoxSizes.forEach((size) => assert.throws(() => engine.createBoxMesh({ size }), /option `size` must be a positive number/));
    });
});

test("'Engine.createBoxMesh' should reject the invalid material", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();

        // Act & Assert
        assert.throws(() => engine.createBoxMesh({ material: {} }), /material` must be a `Material` instance/);
    });
});

test("'Engine.createBoxMesh' should create a mesh with the default material", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();

        // Act
        const mesh = engine.createBoxMesh();

        // Assert
        assert.ok(mesh instanceof Mesh);
        assert.ok(mesh.material instanceof VertexColorMaterial);
        assert.equal(mesh.ownsGeometry, true);
        assert.equal(mesh.ownsMaterial, true);
    });
});

test("'Engine.createBoxMesh' should create a mesh with the user-provided material", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine   = EngineTestFactory.createEngine();
        const boxSize  = 2;
        const material = new VertexColorMaterial(engine.webglRenderingContext);

        // Act
        const mesh = engine.createBoxMesh({ size: boxSize, material });

        // Assert
        assert.ok(mesh instanceof Mesh);
        assert.equal(mesh.material, material);
        assert.equal(mesh.ownsGeometry, true);
        assert.equal(mesh.ownsMaterial, false);
    });
});

test("'Engine.render' should delegate to 'Renderer.render' with scene, camera and resize options", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine                    = EngineTestFactory.createEngine({ fitToWindow: true });
        const renderArgs                = [];
        const firstRenderCallIndex      = 0;
        const sceneArgumentIndex        = 0;
        const cameraArgumentIndex       = 1;
        const optionsArgumentIndex      = 2;
        const expectedRenderCallsLength = 1;
        const expectedRenderOptions     = { fitToWindow: true };

        // Act
        engine.renderer.render = (...args) => renderArgs.push(args);
        engine.render();

        // Assert
        assert.equal(renderArgs.length, expectedRenderCallsLength);
        assert.equal(renderArgs[firstRenderCallIndex][sceneArgumentIndex], engine.scene);
        assert.equal(renderArgs[firstRenderCallIndex][cameraArgumentIndex], engine.camera);
        assert.deepEqual(renderArgs[firstRenderCallIndex][optionsArgumentIndex], expectedRenderOptions);
    });
});

test("'Engine.render' should pass the 'fitToWindow' value from the 'Engine' options", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine               = EngineTestFactory.createEngine({ fitToWindow: false });
        const renderArgs           = [];
        const firstRenderCallIndex = 0;
        const optionsArgumentIndex = 2;
        const expectedFitToWindow  = false;

        // Act
        engine.renderer.render = (...args) => renderArgs.push(args);
        engine.render();

        // Assert
        assert.equal(renderArgs[firstRenderCallIndex][optionsArgumentIndex].fitToWindow, expectedFitToWindow);
    });
});

test("'Engine.start' should reject the invalid frame callback", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine               = EngineTestFactory.createEngine();
        const invalidFrameCallback = 'not a function';

        // Act & Assert
        assert.throws(() => engine.start(invalidFrameCallback), /expects a function callback or undefined/);
    });
});

test("'Engine.start' should start the 'requestAnimationFrame' loop and store the frame callback", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        let callbackEngine                  = null;
        const engine                        = EngineTestFactory.createEngine();
        const firstFrameIndex               = 0;
        const firstFrameTimeMs              = 1000;
        const expectedRequestedFramesLength = 2;
        const frameCallback                 = (deltaTimeSeconds, engineTimeSeconds, callbackArgumentEngine) => callbackEngine = callbackArgumentEngine;

        // Act
        engine.start(frameCallback);
        environment.runAnimationFrame(environment.requestedFrames[firstFrameIndex], firstFrameTimeMs);

        // Assert
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
        assert.equal(callbackEngine, engine);
    });
});

test("'Engine.start' should run without a frame callback", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        let renderCount                     = 0;
        const engine                        = EngineTestFactory.createEngine();
        const firstFrameIndex               = 0;
        const firstFrameTimeMs              = 1000;
        const renderCountIncrement          = 1;
        const expectedRenderCount           = 1;
        const expectedRequestedFramesLength = 2;

        // Act
        engine.renderer.render = () => { renderCount += renderCountIncrement; };
        engine.start();
        environment.runAnimationFrame(environment.requestedFrames[firstFrameIndex], firstFrameTimeMs);

        // Assert
        assert.equal(renderCount, expectedRenderCount);
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
    });
});

test("'Engine.start' should not schedule a second frame, when already running", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const engine                        = EngineTestFactory.createEngine();
        const expectedRequestedFramesLength = 1;

        // Act
        engine.start();
        engine.start(() => {});

        // Assert
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
    });
});

test("'Engine.stop' should do nothing, when the engine is not running", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const engine                 = EngineTestFactory.createEngine();
        const expectedCanceledFrames = [];

        // Act
        engine.stop();

        // Assert
        assert.deepEqual(environment.canceledFrames, expectedCanceledFrames);
    });
});

test("'Engine.stop' should cancel the active animation frame", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const firstFrameIndex = 0;
        const engine          = EngineTestFactory.createEngine();

        // Act
        engine.start();
        const frameIdToCancel = environment.requestedFrames[firstFrameIndex];
        engine.stop();

        // Assert
        assert.deepEqual(environment.canceledFrames, [frameIdToCancel]);
    });
});

test("'Engine.stop' should allow the engine to start again", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const engine                        = EngineTestFactory.createEngine();
        const firstFrameIndex               = 0;
        const secondFrameIndex              = 1;
        const expectedRequestedFramesLength = 2;

        // Act
        engine.start();
        engine.stop();
        engine.start();

        // Assert
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
        assert.notEqual(environment.requestedFrames[firstFrameIndex], environment.requestedFrames[secondFrameIndex]);
    });
});

test("'Engine.setCamera' should reject the invalid camera", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();

        // Act & Assert
        assert.throws(() => engine.setCamera({}), /expects a `Camera` instance/);
    });
});

test("'Engine.setCamera' should accept the camera-derived instance and update the active camera", () => {
    withFakeBrowserWebGLEnvironment(() => {
        // Arrange
        const engine = EngineTestFactory.createEngine();
        const camera = new PerspectiveCamera(Math.PI / 3, 1, 0.1, 100);

        // Act
        engine.setCamera(camera);

        // Assert
        assert.equal(engine.camera, camera);
    });
});


test("'Engine' animation frame should update time, call frame callback, render and request next frame", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        let renderCount                     = 0;
        const engine                        = EngineTestFactory.createEngine();
        const callbackCalls                 = [];
        const firstFrameIndex               = 0;
        const secondFrameIndex              = 1;
        const firstCallbackIndex            = 0;
        const secondCallbackIndex           = 1;
        const firstFrameTimeMs              = 1000;
        const secondFrameTimeMs             = 1250;
        const renderCountIncrement          = 1;
        const expectedDeltaTimeSeconds      = [0, 0.25];
        const expectedEngineTimeSeconds     = [0, 0.25];
        const expectedRenderCount           = 2;
        const expectedRequestedFramesLength = 3;

        // Act
        engine.renderer.render = () => { renderCount += renderCountIncrement; };
        engine.start((deltaTimeSeconds, engineTimeSeconds, callbackEngine) => callbackCalls.push({ deltaTimeSeconds, engineTimeSeconds, callbackEngine }));
        environment.runAnimationFrame(environment.requestedFrames[firstFrameIndex], firstFrameTimeMs);
        environment.runAnimationFrame(environment.requestedFrames[secondFrameIndex], secondFrameTimeMs);

        // Assert
        assert.deepEqual(callbackCalls.map((call) => call.deltaTimeSeconds), expectedDeltaTimeSeconds);
        assert.deepEqual(callbackCalls.map((call) => call.engineTimeSeconds), expectedEngineTimeSeconds);
        assert.equal(callbackCalls[firstCallbackIndex].callbackEngine, engine);
        assert.equal(callbackCalls[secondCallbackIndex].callbackEngine, engine);
        assert.equal(renderCount, expectedRenderCount);
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
    });
});

test("'Engine' animation frame should stop before render, when the frame callback stops the engine", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        let renderCount                     = 0;
        const engine                        = EngineTestFactory.createEngine();
        const firstFrameIndex               = 0;
        const firstFrameTimeMs              = 1000;
        const renderCountIncrement          = 1;
        const expectedRenderCount           = 0;
        const expectedRequestedFramesLength = 1;

        // Act
        engine.renderer.render = () => { renderCount += renderCountIncrement; };
        engine.start((deltaTimeSeconds, engineTimeSeconds, callbackEngine) => callbackEngine.stop());

        const frameToCancel = environment.requestedFrames[firstFrameIndex];
        environment.runAnimationFrame(frameToCancel, firstFrameTimeMs);

        // Assert
        assert.equal(renderCount, expectedRenderCount);
        assert.equal(environment.requestedFrames.length, expectedRequestedFramesLength);
        assert.deepEqual(environment.canceledFrames, [frameToCancel]);
    });
});

test("'Engine.start' should replace the loop when restarted inside the frame callback", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const frameTimes  = [];
        const clearCalls  = [];
        const initialTime = EngineTestFixtures.INITIAL_TIME_SECONDS;
        const engine      = EngineTestFactory.createEngine();
        engine.webglRenderingContext.clear = (mask) => clearCalls.push(mask);

        // Act
        engine.start(() => {
            engine.stop();
            engine.start((delta, elapsed) => frameTimes.push([delta, elapsed]));
        });

        const [firstFrame] = environment.requestedFrames;
        environment.runAnimationFrame(firstFrame, EngineTestFixtures.FIRST_FRAME_MS);

        const requestsAfterRestart = environment.requestedFrames.length;
        const clearsAfterRestart   = clearCalls.slice();
        const [, restartedFrame]   = environment.requestedFrames;
        environment.runAnimationFrame(restartedFrame, EngineTestFixtures.RESTARTED_FRAME_MS);

        const [, , pendingFrame] = environment.requestedFrames;
        engine.stop();

        // Assert
        assert.equal(requestsAfterRestart, EngineTestFixtures.REQUESTS_AFTER_RESTART);
        assert.deepEqual(clearsAfterRestart, []);
        assert.deepEqual(frameTimes, [[initialTime, initialTime]]);
        assert.equal(clearCalls.length, EngineTestFixtures.RENDERS_AFTER_RESTART);
        assert.equal(environment.requestedFrames.length, EngineTestFixtures.REQUESTS_AFTER_RENDER);
        assert.deepEqual(environment.canceledFrames, [firstFrame, pendingFrame]);
        assert.equal(environment.getAnimationFrameCallback(pendingFrame), undefined);
    });
});

test("'Engine.start' should ignore a stale frame after restarting with the same callback", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const frameTimes    = [];
        const initialTime   = EngineTestFixtures.INITIAL_TIME_SECONDS;
        const engine        = EngineTestFactory.createEngine();
        const frameCallback = (delta, elapsed) => frameTimes.push([delta, elapsed]);

        // Act
        engine.start(frameCallback);

        const [firstFrame] = environment.requestedFrames;
        const staleFrame   = environment.getAnimationFrameCallback(firstFrame);
        engine.stop();
        engine.start(frameCallback);
        staleFrame(EngineTestFixtures.FIRST_FRAME_MS);

        const [, restartedFrame] = environment.requestedFrames;
        environment.runAnimationFrame(restartedFrame, EngineTestFixtures.RESTARTED_FRAME_MS);
        engine.stop();

        // Assert
        assert.deepEqual(frameTimes, [[initialTime, initialTime]]);
        assert.equal(environment.requestedFrames.length, EngineTestFixtures.REQUESTS_AFTER_RENDER);
    });
});

test("'Engine.start' should keep only the new loop when restarted during rendering", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const engine = EngineTestFactory.createEngine();
        engine.webglRenderingContext.clear = () => {
            engine.stop();
            engine.start();
        };

        // Act
        engine.start();

        const [firstFrame] = environment.requestedFrames;
        environment.runAnimationFrame(firstFrame, EngineTestFixtures.FIRST_FRAME_MS);

        const [, restartedFrame] = environment.requestedFrames;
        engine.stop();

        // Assert
        assert.equal(environment.requestedFrames.length, EngineTestFixtures.REQUESTS_AFTER_RESTART);
        assert.deepEqual(environment.canceledFrames, [firstFrame, restartedFrame]);
        assert.equal(environment.getAnimationFrameCallback(restartedFrame), undefined);
    });
});

test("'Engine.create' should return an 'Engine' instance and pass canvas and options to constructor", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas  = environment.createCanvas();
        const options = { initialCameraZ: 9 };

        // Act
        const engine = Engine.create(canvas, options);

        // Assert
        assert.ok(engine instanceof Engine);
        assert.equal(engine.webglRenderingContext, canvas.context);
        assert.equal(engine.camera.position.z, options.initialCameraZ);
    });
});

test("'Engine' should cancel both loops on a lost canvas without affecting another canvas", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const canvas           = environment.createCanvas();
        const first            = new Engine(canvas);
        const second           = new Engine(canvas);
        const other            = EngineTestFactory.createEngine();
        const callbacks        = [];
        const expectedRequests = 4;

        // Engine setup is not part of the 'Act' stage
        first.start(()  => callbacks.push(first));
        second.start(() => callbacks.push(second));
        other.start(()  => callbacks.push(other));

        const [firstFrame, secondFrame, otherFrame] = environment.requestedFrames;
        const staleFrame = environment.getAnimationFrameCallback(firstFrame);

        // Act
        environment.loseContext(canvas);
        first.start();

        environment.restoreContext(canvas);
        first.start();

        staleFrame(EngineTestFixtures.FIRST_FRAME_MS);
        environment.runAnimationFrame(otherFrame, EngineTestFixtures.FIRST_FRAME_MS);

        // Assert
        assert.deepEqual(callbacks, [other]);
        assert.deepEqual(environment.canceledFrames, [firstFrame, secondFrame]);
        assert.equal(environment.getAnimationFrameCallback(firstFrame), undefined);
        assert.equal(environment.getAnimationFrameCallback(secondFrame), undefined);
        assert.equal(environment.requestedFrames.length, expectedRequests);
    });
});

test("'Engine' should skip the frame callback when native loss precedes the canvas event", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const engine    = EngineTestFactory.createEngine();
        const callbacks = [];

        // Engine setup is not part of the 'Act' stage
        engine.start(() => callbacks.push(engine));
        const [frame] = environment.requestedFrames;

        // Act
        engine.webglRenderingContext.lost = true;
        environment.runAnimationFrame(frame, EngineTestFixtures.FIRST_FRAME_MS);

        // Assert
        assert.deepEqual(callbacks, []);
        assert.deepEqual(environment.requestedFrames, [frame]);
        assert.deepEqual(environment.canceledFrames, [frame]);
    });
});

test("'Engine' should stop before rendering if the frame callback loses the context", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const engine  = EngineTestFactory.createEngine();
        const renders = [];

        // Engine setup is not part of the 'Act' stage
        engine.render = () => renders.push(engine);
        engine.start(() => engine.webglRenderingContext.lost = true);

        const [frame] = environment.requestedFrames;

        // Act
        environment.runAnimationFrame(frame, EngineTestFixtures.FIRST_FRAME_MS);

        // Assert
        assert.deepEqual(renders, []);
        assert.deepEqual(environment.requestedFrames, [frame]);
        assert.deepEqual(environment.canceledFrames, [frame]);
    });
});
