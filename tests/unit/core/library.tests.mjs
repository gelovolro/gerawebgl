import test                         from 'node:test';
import assert                       from 'node:assert/strict';
import * as Library                 from '../../../core/library.js';
import * as BrowserTestFixtures     from '../../helpers/fake-browser-webgl-environment.mjs';
import { WebGLContext }             from '../../../core/webgl-context.js';
import { Matrix4 }                  from '../../../core/math/matrix4.js';
import { Quaternion }               from '../../../core/math/quaternion.js';
import { Vector3 }                  from '../../../core/math/vector3.js';
import { Vector3Math }              from '../../../core/math/vector3-math.js';
import { Curve3 }                   from '../../../core/math/curve3.js';
import { CatmullRomCurve3 }         from '../../../core/math/catmull-rom-curve3.js';
import { Path3D }                   from '../../../core/math/path3d.js';
import { Geometry }                 from '../../../core/geometry/geometry.js';
import { CustomGeometry }           from '../../../core/geometry/custom-geometry.js';
import { BoxGeometry }              from '../../../core/geometry/box-geometry.js';
import { PlaneGeometry }            from '../../../core/geometry/plane-geometry.js';
import { SphereGeometry }           from '../../../core/geometry/sphere-geometry.js';
import { TorusGeometry }            from '../../../core/geometry/torus-geometry.js';
import { ConeGeometry }             from '../../../core/geometry/cone-geometry.js';
import { PyramidGeometry }          from '../../../core/geometry/pyramid-geometry.js';
import { HeightmapGeometry }        from '../../../core/geometry/heightmap-geometry.js';
import { PointsGeometry }           from '../../../core/geometry/points-geometry.js';
import { PolylineGeometry }         from '../../../core/geometry/polyline-geometry.js';
import { TubeLineGeometry }         from '../../../core/geometry/tube-line-geometry.js';
import { ShaderProgram }            from '../../../core/shader/shader-program.js';
import { Material }                 from '../../../core/material/material.js';
import { VertexColorMaterial }      from '../../../core/material/vertex-color-material.js';
import { SolidColorMaterial }       from '../../../core/material/solid-color-material.js';
import { TexturedMaterial }         from '../../../core/material/textured-material.js';
import { NormalMaterial }           from '../../../core/material/normal-material.js';
import { DirectionalLightMaterial } from '../../../core/material/directional-light-material.js';
import { LambertMaterial }          from '../../../core/material/lambert-material.js';
import { PhongMaterial }            from '../../../core/material/phong-material.js';
import { PointsMaterial }           from '../../../core/material/points-material.js';
import { MtlStandardMaterial }      from '../../../core/material/mtl-standard-material.js';
import { Texture2D }                from '../../../core/texture/texture2d.js';
import { Object3D }                 from '../../../core/scene/object3d.js';
import { Mesh }                     from '../../../core/scene/mesh.js';
import { Scene }                    from '../../../core/scene/scene.js';
import { Camera }                   from '../../../core/scene/camera.js';
import { PerspectiveCamera }        from '../../../core/scene/perspective-camera.js';
import { OrthographicCamera }       from '../../../core/scene/orthographic-camera.js';
import { FirstPersonCamera }        from '../../../core/scene/first-person-camera.js';
import { ThirdPersonCamera }        from '../../../core/scene/third-person-camera.js';
import { Renderer }                 from '../../../core/render/renderer.js';
import { Engine }                   from '../../../core/engine/engine.js';
import { FpsCounter }               from '../../../core/debug/fps-counter.js';
import { LightGizmo }               from '../../../core/debug/light-gizmo.js';
import { TransformGizmo }           from '../../../core/debug/transform-gizmo.js';
import { ObjMtlLoader }             from '../../../core/loaders/obj-mtl/obj-mtl-loader.js';
import { OrbitControls }            from '../../../core/controls/orbit-controls.js';
import { KeyboardControls }         from '../../../core/controls/keyboard-controls.js';
import { FirstPersonControls }      from '../../../core/controls/first-person-controls.js';
import { ThirdPersonControls }      from '../../../core/controls/third-person-controls.js';
import { Raycaster }                from '../../../core/interaction/raycaster.js';
import { Light }                    from '../../../core/light/light.js';
import { DirectionalLight }         from '../../../core/light/directional-light.js';
import { AmbientLight }             from '../../../core/light/ambient-light.js';

class LibraryTestFixtures {
    // Timestamp for the first frame after native context restoration
    static RESTORED_FRAME_MS = 1000;

    static NAMESPACES = Object.freeze({
        Math: Object.freeze({
            Matrix4,
            Quaternion,
            Vector3,
            Vector3Math,
            Curve3,
            CatmullRomCurve3,
            Path3D
        }),

        Geometries: Object.freeze({
            Geometry,
            CustomGeometry,
            BoxGeometry,
            PlaneGeometry,
            SphereGeometry,
            TorusGeometry,
            ConeGeometry,
            PyramidGeometry,
            HeightmapGeometry,
            PointsGeometry,
            PolylineGeometry,
            TubeLineGeometry
        }),

        Materials: Object.freeze({
            Material,
            VertexColorMaterial,
            SolidColorMaterial,
            TexturedMaterial,
            NormalMaterial,
            DirectionalLightMaterial,
            LambertMaterial,
            PhongMaterial,
            PointsMaterial,
            MtlStandardMaterial
        }),

        Textures : Object.freeze({ Texture2D }),
        Controls : Object.freeze({ OrbitControls, KeyboardControls, FirstPersonControls, ThirdPersonControls }),
        Loaders  : Object.freeze({ ObjMtlLoader }),
        Debug    : Object.freeze({ FpsCounter, LightGizmo, TransformGizmo }),
        LowLevel : Object.freeze({ ShaderProgram })
    });

    static API = Object.freeze({
        Engine,
        createEngine: Engine.create,
        WebGLContext,
        Renderer,
        Scene,
        Camera,
        PerspectiveCamera,
        OrthographicCamera,
        FirstPersonCamera,
        ThirdPersonCamera,
        Object3D,
        Mesh,
        Raycaster,
        Light,
        DirectionalLight,
        AmbientLight,
        ...this.NAMESPACES
    });
}

test("'GeraWebGL' should expose the same object through its named and default exports", () => {
    // Arrange
    const expected = ['GeraWebGL', 'default'];

    // Act
    const names = Object.keys(Library).sort();

    // Assert
    assert.deepEqual(names, expected);
    assert.equal(Library.default, Library.GeraWebGL);
});

test("'GeraWebGL' should expose only the public API with each member in its original namespace", () => {
    // Arrange
    const expected = LibraryTestFixtures.API;

    // Act
    const actual = Library.GeraWebGL;

    // Assert
    assert.deepEqual(actual, expected);
});

test("'GeraWebGL' should freeze the public API and all grouped namespaces", () => {
    // Arrange
    const names = Object.keys(LibraryTestFixtures.NAMESPACES);

    // Act
    const frozen     = Object.isFrozen(Library.GeraWebGL);
    const namespaces = names.filter(name => Object.isFrozen(Library.GeraWebGL[name]));

    // Assert
    assert.equal(frozen, true);
    assert.deepEqual(namespaces, names);
});

test("'GeraWebGL.createEngine' should work both as a namespace method and as a detached factory", () => {
    BrowserTestFixtures.withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const canvas           = environment.createCanvas();
        const otherCanvas      = environment.createCanvas();
        const { createEngine } = Library.GeraWebGL;

        // Act
        const engine = Library.GeraWebGL.createEngine(canvas);
        const other  = createEngine(otherCanvas);

        // Assert
        assert.ok(engine instanceof Engine);
        assert.equal(engine.webglRenderingContext, canvas.context);

        assert.ok(other instanceof Engine);
        assert.equal(other.webglRenderingContext, otherCanvas.context);
        assert.notEqual(other, engine);
    });
});

test("'GeraWebGL.createEngine' should resume only the running engine on a shared canvas", () => {
    BrowserTestFixtures.withFakeBrowserWebGLEnvironment(environment => {
        // Arrange
        const calls    = [];
        const canvas   = environment.createCanvas();
        const engine   = Library.GeraWebGL.createEngine(canvas);
        const other    = Library.GeraWebGL.createEngine(canvas);
        const scene    = engine.scene;
        const camera   = engine.camera;
        const renderer = engine.renderer;

        // Start both loops before simulating a shared context loss
        engine.start((delta, elapsed, owner) => calls.push(owner));
        other.start(() => calls.push(other));

        // Act
        environment.loseContext(canvas);
        other.stop();
        environment.restoreContext(canvas);

        // Run the resumed frame to verify that only the active engine continues rendering
        const [first, second, resumed, ...extraRequests] = environment.requestedFrames;
        environment.runAnimationFrame(resumed, LibraryTestFixtures.RESTORED_FRAME_MS);

        // Assert
        assert.deepEqual(environment.canceledFrames, [first, second]);
        assert.deepEqual(extraRequests, []);
        assert.deepEqual(calls, [engine]);

        assert.equal(engine.scene, scene);
        assert.equal(engine.camera, camera);
        assert.equal(engine.renderer, renderer);
        assert.equal(engine.webglRenderingContext, canvas.context);
    });
});
