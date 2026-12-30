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
    // Frame timing and request counts across context loss and restoration
    static LAST_REQUEST_OFFSET       = -1;
    static INITIAL_TIME_MS           = 0;
    static NEXT_FRAME_MS             = 250;
    static RESTORED_FRAME_MS         = 61000;
    static FOLLOWING_FRAME_MS        = 61250;
    static FRAME_INTERVAL_SECONDS    = 0.25;
    static ELAPSED_AFTER_RESUME      = 0.5;
    static SHARED_CANVAS_REQUESTS    = 6;
    static REQUESTS_AFTER_TWO_LOSSES = 5;
    static FIRST_FRAME_MS            = 1000;
    static RESTARTED_FRAME_MS        = 1250;
    static INITIAL_TIME_SECONDS      = 0;
    static REQUESTS_AFTER_RESTART    = 2;
    static REQUESTS_AFTER_RENDER     = 3;
    static RENDERS_AFTER_RESTART     = 1;
    static NON_POSITIVE_CAMERA_Z     = Object.freeze([0, -5]);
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

test("'Engine' should pause and resume both loops on a shared canvas without affecting another canvas", () => {
    withFakeBrowserWebGLEnvironment((environment) => {
        // Arrange
        const callbacks        = [];
        const canvas           = environment.createCanvas();
        const first            = new Engine(canvas);
        const second           = new Engine(canvas);
        const other            = EngineTestFactory.createEngine();
        const expectedRequests = EngineTestFixtures.SHARED_CANVAS_REQUESTS;

        // Engine setup is not part of the 'Act' stage
        first.start(()  => callbacks.push(first));
        second.start(() => callbacks.push(second));
        other.start(()  => callbacks.push(other));

        // Capture the original frame identifiers and retain a callback to simulate stale execution
        const [firstFrame, secondFrame, otherFrame] = environment.requestedFrames;
        const staleFrame = environment.getAnimationFrameCallback(firstFrame);

        // Act
        environment.loseContext(canvas);
        first.start();

        // Repeated starts must not replace the original callbacks or duplicate the resumed loops
        const pending = environment.requestedFrames.slice();
        environment.restoreContext(canvas);
        first.start();

        // Invoke the stale callback and run the unaffected canvas loop independently
        staleFrame(EngineTestFixtures.FIRST_FRAME_MS);
        environment.runAnimationFrame(otherFrame, EngineTestFixtures.FIRST_FRAME_MS);

        // Both resumed requests must belong to the original owners
        const beforeResume = callbacks.slice();
        const scheduled    = environment.requestedFrames.length;

        // Skip the original requests and extract both resumed frame identifiers
        const [, , , resumedFirst, resumedSecond] = environment.requestedFrames;

        // Run both resumed loops at the same timestamp to simulate a shared animation frame
        environment.runAnimationFrame(resumedFirst, EngineTestFixtures.RESTORED_FRAME_MS);
        environment.runAnimationFrame(resumedSecond, EngineTestFixtures.RESTORED_FRAME_MS);

        // Assert
        assert.deepEqual(pending, [firstFrame, secondFrame, otherFrame]);
        assert.deepEqual(beforeResume, [other]);
        assert.deepEqual(callbacks, [other, first, second]);

        assert.deepEqual(environment.canceledFrames, [firstFrame, secondFrame]);
        assert.equal(environment.getAnimationFrameCallback(firstFrame), undefined);
        assert.equal(environment.getAnimationFrameCallback(secondFrame), undefined);
        assert.equal(scheduled, expectedRequests);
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

test("'Engine' should retain animation time and discard stale frames across consecutive losses", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const times    = [];
        const zero     = EngineTestFixtures.INITIAL_TIME_SECONDS;
        const interval = EngineTestFixtures.FRAME_INTERVAL_SECONDS;
        const engine   = EngineTestFactory.createEngine();
        const canvas   = engine.webglRenderingContext.canvas;

        // Start at timestamp zero to distinguish a valid timestamp from an uninitialized clock
        engine.start((delta, elapsed) => times.push([delta, elapsed]));

        // Act
        const [first] = environment.requestedFrames;
        environment.runAnimationFrame(first, EngineTestFixtures.INITIAL_TIME_MS);

        // Advance the animation clock by one frame interval before context loss
        const [, next] = environment.requestedFrames;
        environment.runAnimationFrame(next, EngineTestFixtures.NEXT_FRAME_MS);

        // Lose the context again before the first resumed frame can run
        environment.loseContext(canvas);
        environment.restoreContext(canvas);

        // Capture the pending frame and retain the first resumed callback
        const [, , pending, interrupted] = environment.requestedFrames;
        const staleFrame = environment.getAnimationFrameCallback(interrupted);

        // Interrupt the resumed loop and simulate a duplicate restoration event
        environment.loseContext(canvas);
        environment.restoreContext(canvas);
        environment.restoreContext(canvas);
        staleFrame(EngineTestFixtures.FIRST_FRAME_MS);

        // Only the most recent request may advance the animation
        const requests = environment.requestedFrames.slice();
        const resumed  = requests.at(EngineTestFixtures.LAST_REQUEST_OFFSET);
        environment.runAnimationFrame(resumed, EngineTestFixtures.RESTORED_FRAME_MS);

        // Advance one more frame to verify that normal timing resumes
        const following = environment.requestedFrames.at(EngineTestFixtures.LAST_REQUEST_OFFSET);
        environment.runAnimationFrame(following, EngineTestFixtures.FOLLOWING_FRAME_MS);

        // Assert
        assert.equal(requests.length, EngineTestFixtures.REQUESTS_AFTER_TWO_LOSSES);
        assert.deepEqual(environment.canceledFrames, [pending, interrupted]);
        assert.deepEqual(times, [
            [zero, zero],
            [interval, interval],
            [zero, interval],
            [interval, EngineTestFixtures.ELAPSED_AFTER_RESUME]
        ]);
    });
});

test("'Engine.stop' should cancel automatic resume and allow a fresh start during loss", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const calls  = [];
        const zero   = EngineTestFixtures.INITIAL_TIME_SECONDS;
        const engine = EngineTestFactory.createEngine();
        const canvas = engine.webglRenderingContext.canvas;

        // Start the original loop and capture its pending frame
        engine.start(() => calls.push(engine));
        const [first] = environment.requestedFrames;

        // Act
        environment.loseContext(canvas);
        engine.stop();
        environment.restoreContext(canvas);

        // Capture scheduled requests to verify that manual stop prevented automatic resume
        const afterStop = environment.requestedFrames.slice();

        // A new start waits for native recovery and keeps its first callback
        environment.loseContext(canvas);
        engine.start((delta, elapsed) => calls.push([delta, elapsed]));
        engine.start(() => calls.push(engine));

        // Dispatch a premature restoration event while the native context is still lost
        canvas.dispatchEvent(new Event('webglcontextrestored'));

        // Capture scheduled requests before native recovery
        const duringLoss = environment.requestedFrames.slice();

        // Restore the native context to activate the pending loop
        environment.restoreContext(canvas);

        // Run the first frame of the new loop to verify that timing starts from zero
        const [, resumed] = environment.requestedFrames;
        environment.runAnimationFrame(resumed, EngineTestFixtures.RESTORED_FRAME_MS);

        // Assert
        assert.deepEqual(afterStop, [first]);
        assert.deepEqual(duringLoss, [first]);
        assert.deepEqual(environment.canceledFrames, [first]);
        assert.deepEqual(calls, [[zero, zero]]);
    });
});

test("'Engine' should pause when a frame callback accesses a resource during native loss", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const calls    = [];
        const renders  = [];
        const zero     = EngineTestFixtures.INITIAL_TIME_SECONDS;
        const engine   = EngineTestFactory.createEngine();
        const context  = engine.webglRenderingContext;
        const material = new VertexColorMaterial(context);

        // Access the shader before the browser delivers the loss event
        engine.render = () => renders.push(engine);

        // Simulate native context loss before the first shader access
        engine.start((delta) => {
            if (!calls.length) {
                context.lost = true;
            }

            calls.push(delta);
            material.use();
        });

        // Act
        const [frame] = environment.requestedFrames;
        environment.runAnimationFrame(frame, EngineTestFixtures.FIRST_FRAME_MS);
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);

        // Run the resumed frame to verify recovery with zero delta time
        const [, resumed] = environment.requestedFrames;
        environment.runAnimationFrame(resumed, EngineTestFixtures.RESTORED_FRAME_MS);

        // Assert
        assert.deepEqual(calls, [zero, zero]);
        assert.deepEqual(renders, [engine]);
        assert.deepEqual(environment.canceledFrames, [frame]);
    });
});

test("'Engine' should stop after a failed rebuild and allow a manual retry", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const failure     = new Error('Shader rebuild failed.');
        const engine      = EngineTestFactory.createEngine();
        const context     = engine.webglRenderingContext;
        const compile     = context.compileShader;
        let uploadedBytes = null;

        // Allow the geometry to validate its restored buffer storage on retry
        context.bufferData         = (target, data) => { uploadedBytes = data.byteLength; };
        context.getBufferParameter = () => uploadedBytes;

        // Prepare the original mesh and start the rendering loop
        const mesh = engine.createBoxMesh();
        engine.scene.add(mesh);
        engine.start();

        // Simulate context loss and restoration to invalidate existing GPU resources
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);

        // Force shader compilation to fail during the first resumed render
        context.compileShader = () => { throw failure; };

        // Act & Assert
        const [first, resumed] = environment.requestedFrames;
        assert.throws(() => environment.runAnimationFrame(resumed, EngineTestFixtures.RESTORED_FRAME_MS), failure);

        // Subsequent events must not restart the failed loop
        context.compileShader = compile;
        environment.loseContext(context.canvas);
        environment.restoreContext(context.canvas);
        assert.deepEqual(environment.requestedFrames, [first, resumed]);

        // Restart the engine explicitly after the failed rebuild
        engine.start();

        // Run the frame scheduled by the manual restart
        const retry = environment.requestedFrames.at(EngineTestFixtures.LAST_REQUEST_OFFSET);
        environment.runAnimationFrame(retry, EngineTestFixtures.FOLLOWING_FRAME_MS);

        // Verify that the manual retry draws the original mesh exactly once
        const [draw, ...extraDraws] = environment.drawCalls;
        assert.equal(draw.count, mesh.geometry.getIndexCount(false));
        assert.deepEqual(extraDraws, []);
    });
});

test("'Engine' should preserve a replacement loop when the previous callback throws", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const calls   = [];
        const failure = new Error('Previous callback failed.');
        const engine  = EngineTestFactory.createEngine();

        // Replace the active loop before throwing an error from the original callback
        engine.start(() => {
            engine.stop();
            engine.start(() => calls.push(engine));
            throw failure;
        });

        // Act & Assert
        const [first] = environment.requestedFrames;
        assert.throws(() => environment.runAnimationFrame(first, EngineTestFixtures.FIRST_FRAME_MS), failure);

        // Verify that the previous callback failure did not cancel the replacement loop
        const [, replacement] = environment.requestedFrames;
        environment.runAnimationFrame(replacement, EngineTestFixtures.RESTARTED_FRAME_MS);
        assert.deepEqual(calls, [engine]);
    });
});

test("'Engine.stop' should detach both lifecycle listeners when stopped inside a resumed callback", () => {
    withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const added       = [];
        const removed     = [];
        const renders     = [];
        const engine      = EngineTestFactory.createEngine();
        const canvas      = engine.webglRenderingContext.canvas;
        const subscribe   = canvas.addEventListener.bind(canvas);
        const unsubscribe = canvas.removeEventListener.bind(canvas);

        // Record only engine subscriptions after shared context setup
        canvas.addEventListener = (name, handler) => {
            added.push([name, handler]);
            subscribe(name, handler);
        };

        // Record listener removals to verify that both lifecycle subscriptions are released
        canvas.removeEventListener = (name, handler) => {
            removed.push([name, handler]);
            unsubscribe(name, handler);
        };

        // Track render calls and stop the engine from inside the first resumed callback
        engine.render = () => renders.push(engine);
        engine.start(() => engine.stop());

        // Act
        environment.loseContext(canvas);
        environment.restoreContext(canvas);

        // Run the resumed frame to trigger manual shutdown before rendering
        const [first, resumed] = environment.requestedFrames;
        environment.runAnimationFrame(resumed, EngineTestFixtures.RESTORED_FRAME_MS);

        // A later restoration must leave the stopped engine idle
        environment.loseContext(canvas);
        environment.restoreContext(canvas);

        // Assert
        assert.deepEqual(added.map(([name]) => name), ['webglcontextlost', 'webglcontextrestored']);
        assert.deepEqual(removed, added);
        assert.deepEqual(renders, []);
        assert.deepEqual(environment.requestedFrames, [first, resumed]);
    });
});
