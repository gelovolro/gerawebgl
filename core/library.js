import { Engine }                   from './engine/engine.js';
import { WebGLContext }             from './webgl-context.js';
import { Renderer }                 from './render/renderer.js';
import { Scene }                    from './scene/scene.js';
import { Camera }                   from './scene/camera.js';
import { PerspectiveCamera }        from './scene/perspective-camera.js';
import { OrthographicCamera }       from './scene/orthographic-camera.js';
import { FirstPersonCamera }        from './scene/first-person-camera.js';
import { ThirdPersonCamera }        from './scene/third-person-camera.js';
import { Object3D }                 from './scene/object3d.js';
import { Mesh }                     from './scene/mesh.js';
import { Raycaster }                from './interaction/raycaster.js';
import { Light }                    from './light/light.js';
import { DirectionalLight }         from './light/directional-light.js';
import { AmbientLight }             from './light/ambient-light.js';
import { Matrix4 }                  from './math/matrix4.js';
import { Quaternion }               from './math/quaternion.js';
import { Vector3 }                  from './math/vector3.js';
import { Vector3Math }              from './math/vector3-math.js';
import { Curve3 }                   from './math/curve3.js';
import { CatmullRomCurve3 }         from './math/catmull-rom-curve3.js';
import { Path3D }                   from './math/path3d.js';
import { Geometry }                 from './geometry/geometry.js';
import { BoxGeometry }              from './geometry/box-geometry.js';
import { PlaneGeometry }            from './geometry/plane-geometry.js';
import { SphereGeometry }           from './geometry/sphere-geometry.js';
import { TorusGeometry }            from './geometry/torus-geometry.js';
import { ConeGeometry }             from './geometry/cone-geometry.js';
import { PyramidGeometry }          from './geometry/pyramid-geometry.js';
import { CustomGeometry }           from './geometry/custom-geometry.js';
import { HeightmapGeometry }        from './geometry/heightmap-geometry.js';
import { PointsGeometry }           from './geometry/points-geometry.js';
import { PolylineGeometry }         from './geometry/polyline-geometry.js';
import { TubeLineGeometry }         from './geometry/tube-line-geometry.js';
import { Texture2D }                from './texture/texture2d.js';
import { Material }                 from './material/material.js';
import { VertexColorMaterial }      from './material/vertex-color-material.js';
import { SolidColorMaterial }       from './material/solid-color-material.js';
import { TexturedMaterial }         from './material/textured-material.js';
import { NormalMaterial }           from './material/normal-material.js';
import { DirectionalLightMaterial } from './material/directional-light-material.js';
import { LambertMaterial }          from './material/lambert-material.js';
import { PhongMaterial }            from './material/phong-material.js';
import { PointsMaterial }           from './material/points-material.js';
import { MtlStandardMaterial }      from './material/mtl-standard-material.js';
import { OrbitControls }            from './controls/orbit-controls.js';
import { KeyboardControls }         from './controls/keyboard-controls.js';
import { ThirdPersonControls }      from './controls/third-person-controls.js';
import { FirstPersonControls }      from './controls/first-person-controls.js';
import { ObjMtlLoader }             from './loaders/obj-mtl/obj-mtl-loader.js';
import { FpsCounter }               from './debug/fps-counter.js';
import { LightGizmo }               from './debug/light-gizmo.js';
import { TransformGizmo }           from './debug/transform-gizmo.js';
import { ShaderProgram }            from './shader/shader-program.js';

/**
 * Public API shared by the named and default exports.
 * The root object and its nested namespaces are frozen.
 *
 * @namespace
 * @property {Function} Engine             - Creates a rendering engine for an HTML canvas.
 * @property {Function} createEngine       - Alias for {@link Engine.create}.
 * @property {Function} WebGLContext       - Manages the WebGL 2 context for a canvas.
 * @property {Function} Renderer           - Draws a scene from a camera.
 * @property {Function} Scene              - Holds the objects to render.
 * @property {Function} Camera             - Base class for scene cameras.
 * @property {Function} PerspectiveCamera  - Projects objects with perspective.
 * @property {Function} OrthographicCamera - Projects objects without perspective.
 * @property {Function} FirstPersonCamera  - Provides the first-person view.
 * @property {Function} ThirdPersonCamera  - Provides the third-person view.
 * @property {Function} Object3D           - Base class for objects with a position, rotation and scale.
 * @property {Function} Mesh               - Combines geometry and material in a scene object.
 * @property {Function} Raycaster          - Tests a ray for intersections with scene objects.
 * @property {Function} Light              - Abstract base class for scene lights.
 * @property {Function} DirectionalLight   - Lights the scene from a fixed direction.
 * @property {Function} AmbientLight       - Adds uniform illumination to the scene.
 *
 * @property {Object} Math                 - Matrices, quaternions, vectors, curves and paths.
 * @property {Object} Geometries           - Built-in shapes and custom mesh geometry.
 * @property {Object} Textures             - Texture resources such as {@link Texture2D}.
 * @property {Object} Materials            - Surface shading, textures and point rendering.
 * @property {Object} Controls             - Keyboard input, camera orbits and first- and third-person views.
 * @property {Object} Loaders              - OBJ and MTL loading through {@link ObjMtlLoader}.
 * @property {Object} Debug                - Frame rate counter, light gizmo and transform gizmo.
 * @property {Object} LowLevel             - Direct access to {@link ShaderProgram} for custom shaders.
 *
 * @example
 * import { GeraWebGL } from './gerawebgl.js';
 *
 * const canvas = document.querySelector('#glcanvas');
 * const engine = GeraWebGL.createEngine(canvas);
 */
export const GeraWebGL = Object.freeze({
    // Engine
    Engine,
    createEngine: Engine.create,

    // Rendering and scene
    WebGLContext,
    Renderer,
    Scene,

    // Cameras
    Camera,
    PerspectiveCamera,
    OrthographicCamera,
    FirstPersonCamera,
    ThirdPersonCamera,

    // Scene objects and interaction
    Object3D,
    Mesh,
    Raycaster,

    // Lights
    Light,
    DirectionalLight,
    AmbientLight,

    // Grouped namespaces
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
        BoxGeometry,
        PlaneGeometry,
        SphereGeometry,
        TorusGeometry,
        ConeGeometry,
        PyramidGeometry,
        CustomGeometry,
        HeightmapGeometry,
        PointsGeometry,
        PolylineGeometry,
        TubeLineGeometry
    }),

    Textures: Object.freeze({ Texture2D }),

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

    Controls: Object.freeze({
        OrbitControls,
        KeyboardControls,
        ThirdPersonControls,
        FirstPersonControls
    }),

    Loaders: Object.freeze({ ObjMtlLoader }),

    Debug: Object.freeze({
        FpsCounter,
        LightGizmo,
        TransformGizmo
    }),

    // Low-level access (shaders, manual uniforms/attributes)
    LowLevel: Object.freeze({ ShaderProgram })
});

export default GeraWebGL;
