// core/constants/webgl-context.js
var WEBGL_CONTEXT_DEFAULTS = Object.freeze({
  CONTEXT_TYPE: "webgl2",
  DEVICE_PIXEL_RATIO: 1,
  ENABLE_DEPTH_TEST: true
});
var WEBGL_CONTEXT_VIEWPORT_ORIGIN = Object.freeze({
  X: 0,
  Y: 0
});
var WEBGL_CONTEXT_DRAWING_BUFFER = Object.freeze({ MIN_DIMENSION: 1 });
var WEBGL_CONTEXT_COLOR_LIMITS = Object.freeze({
  MIN_COMPONENT: 0,
  MAX_COMPONENT: 1
});
var WEBGL_CONTEXT_DEFAULT_CLEAR_COLOR = Object.freeze([0, 0, 0, 1]);
var WEBGL_CONTEXT_EVENTS = Object.freeze({
  LOST: "webglcontextlost",
  RESTORED: "webglcontextrestored"
});

// core/webgl-context-state.js
var WebGLContextState = class _WebGLContextState {
  /**
   * Shared lifecycle states indexed by their native WebGL rendering contexts.
   * Weak references allow unused contexts to be garbage collected.
   *
   * @type {WeakMap<WebGL2RenderingContext, WebGLContextState>}
   * @private
   */
  static #states = /* @__PURE__ */ new WeakMap();
  /**
   * Native WebGL rendering context whose lifecycle is tracked by this instance.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #context;
  /**
   * Unique identity of the current context generation.
   * Replaced after each successful restoration to invalidate stale GPU resources.
   *
   * @type {object}
   * @private
   */
  #generation = {};
  /**
   * Indicates whether the context has been lost and is awaiting restoration.
   *
   * @type {boolean}
   * @private
   */
  #lost = false;
  /**
   * Optional default state initializer installed by WebGLContext.
   *
   * @type {Function | null}
   */
  restoreDefaults = null;
  /**
   * @param {WebGL2RenderingContext} context - Native rendering context.
   * @returns {WebGLContextState}            - Shared state for the native context.
   */
  static forContext(context) {
    let state = _WebGLContextState.#states.get(context);
    if (!state) {
      state = new _WebGLContextState(context);
      _WebGLContextState.#states.set(context, state);
    }
    return state;
  }
  /**
   * @param {WebGL2RenderingContext} context - Native rendering context.
   * @private
   */
  constructor(context) {
    this.#context = context;
    context.canvas.addEventListener(WEBGL_CONTEXT_EVENTS.LOST, (event) => {
      event.preventDefault();
      this.#lost = true;
    });
    context.canvas.addEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, () => {
      if (!this.#lost || context.isContextLost()) {
        return;
      }
      if (this.restoreDefaults) {
        this.restoreDefaults(context);
      }
      this.#generation = {};
      this.#lost = false;
    });
  }
  /**
   * @returns {object | null} - Current generation, or null until restoration completes.
   */
  get generation() {
    return this.#lost || this.#context.isContextLost() ? null : this.#generation;
  }
  /**
   * @returns {object} - Generation available for GPU operations.
   * @throws {Error} If the context is lost.
   */
  requireGeneration() {
    const generation = this.generation;
    if (!generation) {
      throw new WebGLContextLostError();
    }
    return generation;
  }
};
var WebGLContextLostError = class extends Error {
  constructor() {
    super("WebGL context is lost.");
  }
};

// core/constants/ecmascript-types.js
var ECMASCRIPT_TYPEOF_RESULTS = Object.freeze({
  UNDEFINED: "undefined",
  OBJECT: "object",
  BOOLEAN: "boolean",
  NUMBER: "number",
  BIGINT: "bigint",
  STRING: "string",
  SYMBOL: "symbol",
  FUNCTION: "function"
});

// core/webgl-context.js
var WebGLContext = class _WebGLContext {
  /**
   * Shared lifecycle state of the underlying WebGL rendering context.
   *
   * @type {WebGLContextState}
   * @private
   */
  #state;
  /**
   * Canvas element used by this context.
   * Its drawing buffer dimensions are updated by `resizeToDisplaySize()`.
   *
   * @type {HTMLCanvasElement}
   * @private
   */
  #canvas;
  /**
   * Underlying WebGL2 context used to manage rendering state.
   * Used for updating the viewport and clearing the buffers.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Default clear color for new context instances.
   * Can be changed through `setDefaultClearColor()`.
   *
   * @type {RGBAColor}
   * @private
   */
  static #DEFAULT_CLEAR_COLOR = WEBGL_CONTEXT_DEFAULT_CLEAR_COLOR;
  /**
   * Indicates whether depth testing is enabled for new context instances.
   * Can be changed through `setDepthTestEnabled()`.
   *
   * @type {boolean}
   * @private
   */
  static #ENABLE_DEPTH_TEST = WEBGL_CONTEXT_DEFAULTS.ENABLE_DEPTH_TEST;
  /**
   * Creates a new webgl context, bound to the provided canvas element.
   *
   * @param {HTMLCanvasElement} canvas - Target canvas element used for WebGL rendering.
   * @throws {TypeError}                 If the provided value is not an HTMLCanvasElement.
   * @throws {Error}                     If WebGL2 is not supported by the browser.
   */
  constructor(canvas) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("WebGLContext constructor expects an HTMLCanvasElement.");
    }
    this.#canvas = canvas;
    const webglContext = this.#canvas.getContext(WEBGL_CONTEXT_DEFAULTS.CONTEXT_TYPE);
    if (!webglContext) {
      throw new Error("WebGL2 is not supported in this browser.");
    }
    this.#webglContext = webglContext;
    this.#state = WebGLContextState.forContext(webglContext);
    this.#state.restoreDefaults = _WebGLContext.#restoreDefaults;
    _WebGLContext.#initializeDefaults(webglContext);
  }
  /**
   * @param {WebGL2RenderingContext} webglContext - Restored context.
   * @private
   */
  static #restoreDefaults(webglContext) {
    _WebGLContext.#initializeDefaults(webglContext);
    _WebGLContext.#updateViewport(webglContext);
  }
  /**
   * Existing wrappers become usable once the shared context defaults have been restored.
   *
   * @returns {boolean} - Whether the native context is ready for rendering.
   */
  get canRender() {
    return this.#state.generation !== null;
  }
  /**
   * @param {WebGL2RenderingContext} webglContext - Context whose drawing buffer sets the viewport.
   * @private
   */
  static #updateViewport(webglContext) {
    webglContext.viewport(
      WEBGL_CONTEXT_VIEWPORT_ORIGIN.X,
      WEBGL_CONTEXT_VIEWPORT_ORIGIN.Y,
      webglContext.canvas.width,
      webglContext.canvas.height
    );
  }
  /**
   * Initializes default WebGL state for this context instance (depth testing and clear color).
   *
   * @param {WebGL2RenderingContext} webglContext - Context to initialize.
   * @private
   */
  static #initializeDefaults(webglContext) {
    if (_WebGLContext.#ENABLE_DEPTH_TEST) {
      webglContext.enable(webglContext.DEPTH_TEST);
      webglContext.depthFunc(webglContext.LEQUAL);
    }
    const [red, green, blue, alpha] = _WebGLContext.#DEFAULT_CLEAR_COLOR;
    webglContext.clearColor(red, green, blue, alpha);
  }
  /**
   * Returns the underlying `WebGL2RenderingContext` for direct low-level access.
   *
   * @returns {WebGL2RenderingContext}
   */
  get context() {
    return this.#webglContext;
  }
  /**
   * Resizes the underlying canvas drawing buffer to match its display size and updates the viewport.
   *
   * @param {ResizeToDisplaySizeOptions} [options] - Optional resize options.
   * @returns {boolean}                            - True if the canvas was resized, false otherwise.
   */
  resizeToDisplaySize(options) {
    if (options !== void 0 && (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options))) {
      throw new TypeError("WebGLContext.resizeToDisplaySize expects an options object or undefined.");
    }
    const fitToWindow = options !== void 0 && options.fitToWindow === true;
    if (options !== void 0 && "fitToWindow" in options && typeof options.fitToWindow !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("WebGLContext.resizeToDisplaySize option `fitToWindow` must be a boolean.");
    }
    const pixelRatio = window.devicePixelRatio || WEBGL_CONTEXT_DEFAULTS.DEVICE_PIXEL_RATIO;
    const cssWidth = fitToWindow ? window.innerWidth : this.#canvas.clientWidth;
    const cssHeight = fitToWindow ? window.innerHeight : this.#canvas.clientHeight;
    const targetWidth = Math.max(WEBGL_CONTEXT_DRAWING_BUFFER.MIN_DIMENSION, Math.floor(cssWidth * pixelRatio));
    const targetHeight = Math.max(WEBGL_CONTEXT_DRAWING_BUFFER.MIN_DIMENSION, Math.floor(cssHeight * pixelRatio));
    const isResized = this.#canvas.width !== targetWidth || this.#canvas.height !== targetHeight;
    if (isResized === true) {
      this.#canvas.width = targetWidth;
      this.#canvas.height = targetHeight;
      _WebGLContext.#updateViewport(this.#webglContext);
    }
    return isResized;
  }
  /**
   * Clears both the color and depth buffers using the current clear color.
   */
  clear() {
    this.#webglContext.clear(
      this.#webglContext.COLOR_BUFFER_BIT | this.#webglContext.DEPTH_BUFFER_BIT
    );
  }
  /**
   * Sets the default clear color used when initializing new WebGLContext instances.
   *
   * @param {number} red   - Red component   , from 0 to 1.
   * @param {number} green - Green component , from 0 to 1.
   * @param {number} blue  - Blue component  , from 0 to 1.
   * @param {number} alpha - Alpha component , from 0 to 1.
   * @throws {TypeError}     If any component is not a number.
   * @throws {RangeError}    If any component is outside the [0, 1] range.
   */
  static setDefaultClearColor(red, green, blue, alpha) {
    _WebGLContext.#validateColorComponent("red", red);
    _WebGLContext.#validateColorComponent("green", green);
    _WebGLContext.#validateColorComponent("blue", blue);
    _WebGLContext.#validateColorComponent("alpha", alpha);
    _WebGLContext.#DEFAULT_CLEAR_COLOR = [red, green, blue, alpha];
  }
  /**
   * Enables or disables depth testing for all future WebGLContext instances.
   *
   * @param {boolean} enabled - Whether depth testing should be enabled.
   * @throws {TypeError}        If the provided value is not a boolean.
   */
  static setDepthTestEnabled(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("setDepthTestEnabled expects a boolean value.");
    }
    _WebGLContext.#ENABLE_DEPTH_TEST = enabled;
  }
  /**
   * Validates that a color component is a number in the [0, 1] range.
   *
   * @param {string} componentName - Name of the component (for error messages).
   * @param {number} value         - Component value to validate.
   * @throws {TypeError}             If value is not a number.
   * @throws {RangeError}            If value is outside the [0, 1] range.
   * @private
   */
  static #validateColorComponent(componentName, value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || Number.isNaN(value)) {
      throw new TypeError(`Color component "${componentName}" must be a valid number.`);
    }
    if (value < WEBGL_CONTEXT_COLOR_LIMITS.MIN_COMPONENT || value > WEBGL_CONTEXT_COLOR_LIMITS.MAX_COMPONENT) {
      throw new RangeError(`Color component "${componentName}" must be in the range [0, 1].`);
    }
  }
};

// core/constants/math.js
var MATH_LAYOUT = Object.freeze({
  MATRIX_4X4_ELEMENT_COUNT: 16,
  MATRIX_COLUMN_COUNT: 4,
  MATRIX_ROW_COUNT: 4,
  MATRIX_STRIDE: 4,
  VECTOR3_ELEMENT_COUNT: 3
});
var MATH_COMMON_VALUES = Object.freeze({
  ZERO: 0,
  UNIT: 1
});
var MATH_VECTOR3_COMPONENTS = Object.freeze({
  ZERO: MATH_COMMON_VALUES.ZERO,
  UNIT: MATH_COMMON_VALUES.UNIT
});
var MATH_VECTOR3_INDEXES = Object.freeze({
  X: 0,
  Y: 1,
  Z: 2
});
var MATH_MATRIX4_INDEXES = Object.freeze({
  WORLD_Z_AXIS_X: 8,
  WORLD_Z_AXIS_Y: 9,
  WORLD_Z_AXIS_Z: 10
});
var MATH_MATRIX_VALUES = Object.freeze({
  ZERO: MATH_COMMON_VALUES.ZERO,
  UNIT: MATH_COMMON_VALUES.UNIT
});
var MATH_PERSPECTIVE = Object.freeze({
  HALF_FIELD_OF_VIEW_DIVISOR: 2,
  PROJECTION_SCALE_NUMERATOR: 1,
  DEPTH_RANGE_NUMERATOR: 1,
  Z_RANGE_MULTIPLIER: 2,
  W_COMPONENT_SCALE: -1
});
var MATH_ORTHOGRAPHIC = Object.freeze({ SCALE_NUMERATOR: 2 });
var MATH_CAMERA_LIMITS = Object.freeze({
  MINIMUM_FIELD_OF_VIEW_RADIANS: 0,
  MAXIMUM_FIELD_OF_VIEW_RADIANS: Math.PI,
  MINIMUM_ASPECT_RATIO: 0,
  MINIMUM_NEAR_CLIP_DISTANCE: 0
});
var MATH_VIEW_MATRIX = Object.freeze({ SCALE_INVERSE_NUMERATOR: 1 });
var MATH_MATRIX_INVERSION = Object.freeze({
  MIN_INVERTIBLE_DETERMINANT_ABS: 1e-12,
  INVERSE_DETERMINANT_NUMERATOR: 1
});

// core/constants/renderer.js
var RENDERER_DRAW = Object.freeze({ INDEX_BUFFER_OFFSET_BYTES: 0 });
var RENDERER_OPACITY = Object.freeze({ OPAQUE_THRESHOLD: 1 });
var RENDERER_MATERIAL_APPLY_PARAM_COUNTS = Object.freeze({
  WORLD_MATRIX: 2,
  WORLD_INVERSE_TRANSPOSE: 3,
  CAMERA_POSITION: 4
});
var RENDERER_TRAVERSAL = Object.freeze({
  STACK_EMPTY_LENGTH: 0,
  CHILD_LOOP_START_INDEX: 0,
  CHILD_LOOP_INCREMENT: 1
});

// core/exception-messages/renderer.js
var RENDERER_EXCEPTION_MESSAGES = Object.freeze({
  UNKNOWN_PRIMITIVE: "Renderer received an unknown geometry primitive."
});

// core/math/quaternion.js
var Quaternion = class _Quaternion {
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
  constructor(x = MATH_COMMON_VALUES.ZERO, y = MATH_COMMON_VALUES.ZERO, z = MATH_COMMON_VALUES.ZERO, w = MATH_COMMON_VALUES.UNIT) {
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
    _Quaternion.#assertQuaternion(out, "out");
    _Quaternion.#assertQuaternion(input, "input");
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
    _Quaternion.#assertQuaternion(out, "out");
    _Quaternion.#assertQuaternion(start, "start");
    _Quaternion.#assertQuaternion(end, "end");
    if (!Number.isFinite(factor)) {
      throw new TypeError("`Quaternion.slerp` expects a finite interpolation factor.");
    }
    if (factor < MATH_COMMON_VALUES.ZERO || factor > MATH_COMMON_VALUES.UNIT) {
      throw new RangeError("`Quaternion.slerp` expects an interpolation factor between 0 and 1.");
    }
    const startScale = start.#getScale();
    const endScale = end.#getScale();
    const startX = start.#x / startScale;
    const startY = start.#y / startScale;
    const startZ = start.#z / startScale;
    const startW = start.#w / startScale;
    const endX = end.#x / endScale;
    const endY = end.#y / endScale;
    const endZ = end.#z / endScale;
    const endW = end.#w / endScale;
    const startLength = Math.hypot(startX, startY, startZ, startW);
    const endLength = Math.hypot(endX, endY, endZ, endW);
    const dot = startX * endX + startY * endY + startZ * endZ + startW * endW;
    const cosine = Math.abs(dot) / (startLength * endLength);
    let startWeight = MATH_COMMON_VALUES.UNIT - factor;
    let endWeight = factor;
    if (cosine < MATH_COMMON_VALUES.UNIT) {
      const angle = Math.acos(cosine);
      const sine = Math.sin(angle);
      startWeight = Math.sin(startWeight * angle) / sine;
      endWeight = Math.sin(endWeight * angle) / sine;
    }
    startWeight /= startLength;
    endWeight /= dot < MATH_COMMON_VALUES.ZERO ? -endLength : endLength;
    return out.#writeUnit(
      startWeight * startX + endWeight * endX,
      startWeight * startY + endWeight * endY,
      startWeight * startZ + endWeight * endZ,
      startWeight * startW + endWeight * endW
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
    if (!(value instanceof _Quaternion)) {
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
      throw new TypeError("Quaternion components must be finite numbers.");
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
      throw new RangeError("A zero-length quaternion cannot represent a rotation.");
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
    const length = Math.hypot(x, y, z, w);
    this.#x = x / length;
    this.#y = y / length;
    this.#z = z / length;
    this.#w = w / length;
    return this;
  }
};

// core/math/matrix4.js
var Matrix4 = class _Matrix4 {
  /**
   * Creates a new 4x4 identity matrix:
   *
   * column 0: [ 1, 0, 0, 0 ]
   * column 1: [ 0, 1, 0, 0 ]
   * column 2: [ 0, 0, 1, 0 ]
   * column 3: [ 0, 0, 0, 1 ]
   *
   * @returns {Float32Array} - A new identity matrix.
   */
  static createIdentity() {
    const out = _Matrix4.#createEmpty();
    out[0] = 1;
    out[5] = 1;
    out[10] = 1;
    out[15] = 1;
    return out;
  }
  /**
   * Creates a scale matrix:
   *
   * column 0: [ scaleX, 0,      0,      0 ]
   * column 1: [ 0,      scaleY, 0,      0 ]
   * column 2: [ 0,      0,      scaleZ, 0 ]
   * column 3: [ 0,      0,      0,      1 ]
   *
   * @param {number} scaleX  - Scale along X.
   * @param {number} scaleY  - Scale along Y.
   * @param {number} scaleZ  - Scale along Z.
   * @returns {Float32Array} - A new scale matrix.
   */
  static createScale(scaleX, scaleY, scaleZ) {
    if (typeof scaleX !== "number" || typeof scaleY !== "number" || typeof scaleZ !== "number") {
      throw new TypeError("`Matrix4.createScale` expects numeric arguments.");
    }
    const out = _Matrix4.#createEmpty();
    out[0] = scaleX;
    out[5] = scaleY;
    out[10] = scaleZ;
    out[15] = 1;
    return out;
  }
  /**
   * Creates a perspective projection matrix:
   *
   * column 0: [ projectionScale / aspectRatio, 0,               0,           0 ]
   * column 1: [ 0,                             projectionScale, 0,           0 ]
   * column 2: [ 0,                             0,               depthScale, -1 ]
   * column 3: [ 0,                             0,               depthOffset, 0 ]
   *
   * Perspective projection:
   * - makes farther objects appear smaller and closer objects appear larger
   * - unlike the orthographic projection, object size depends on distance from the camera
   *
   * How the matrix is applied to a 3D point?
   * - the matrix stores projection coefficients, not a projected point
   * - a view-space 3D point [x, y, z] is used as a homogeneous input [x, y, z, 1]
   * - homogeneous input means a 3D point, stored with a helper 'w-component', not a point in 4D space
   * - 'w = 1' means a position, 'w = 0' means a direction, so the translation/depth offset wouldn't apply
   *
   * Multiplying this homogeneous form of the 3D point by the matrix produces the clip-space coordinates:
   *
   * clip x: [ x * projectionScale / aspectRatio ]
   * clip y: [ y * projectionScale               ]
   * clip z: [ z * depthScale + 1 * depthOffset  ]
   * clip w: [ z * (-1) + 1 * 0 = -z             ]
   *
   * About spaces:
   * - world-space describes where an object is in the scene
   * - view-space describes the same object relative to the camera, before the projection
   * - the perspective projection matrix converts the 'view-space' coordinates into the 'clip-space' coordinates
   * - clip-space stores 4 components: [clip x, clip y, clip z, clip w]
   * - clip-space is where projected coordinates are checked against the visible camera volume
   * - after clipping, the perspective divide ('/ clip w') converts clip-space coordinates into NDC coordinates
   *
   * Notes about the projection scale:
   * - the scale uses the half-angle between the camera center line and the vertical view boundary (that's why tangent is used)
   * - tangent describes how wide the vertical view opens from this half-angle
   * - the inverse is used, because tangent gives the view opening, while the matrix needs a scale, that brings this opening back to the unit boundary
   * - the final scale value is the inverse of that opening value (tangent of half of the vertical FOV)
   *
   * Depth mapping:
   * - depth scale controls how the view-space z value is scaled for clip-space z
   * - depth offset shifts the scaled z value so 'near' and 'far' can be mapped to the clip-space depth limits
   *
   * Formulas:
   * - aspect ratio                = viewport width / viewport height
   * - vertical projection scale   = inverse of tangent(half vertical field of view)
   * - horizontal projection scale = vertical projection scale / aspect ratio
   * - depth scale                 = (far + near) / (near - far)
   * - depth offset                = 2 * far * near / (near - far)
   *
   * @param {number} fieldOfViewRadians - Vertical field of view in radians.
   * @param {number} aspectRatio        - Viewport aspect ratio (width / height).
   * @param {number} near               - Near clipping plane, must be '> 0'.
   * @param {number} far                - Far clipping plane, must be '> near'.
   * @returns {Float32Array}            - A new perspective projection matrix.
   * @throws {TypeError}                - If any argument is not a finite number.
   * @throws {RangeError}               - If the projection parameters are invalid or produce non-finite matrix values.
   */
  static createPerspective(fieldOfViewRadians, aspectRatio, near, far) {
    if (!Number.isFinite(fieldOfViewRadians) || !Number.isFinite(aspectRatio) || !Number.isFinite(near) || !Number.isFinite(far)) {
      throw new TypeError("`Matrix4.createPerspective` expects finite numeric arguments.");
    }
    if (fieldOfViewRadians <= MATH_CAMERA_LIMITS.MINIMUM_FIELD_OF_VIEW_RADIANS || fieldOfViewRadians >= MATH_CAMERA_LIMITS.MAXIMUM_FIELD_OF_VIEW_RADIANS) {
      throw new RangeError("`Matrix4.createPerspective` expects `0 < fieldOfViewRadians < Math.PI`.");
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError("`Matrix4.createPerspective` expects a positive aspect ratio.");
    }
    if (near <= MATH_CAMERA_LIMITS.MINIMUM_NEAR_CLIP_DISTANCE || far <= near) {
      throw new RangeError("`Matrix4.createPerspective` expects `0 < near < far`.");
    }
    return _Matrix4.#writePerspectiveIntoUnchecked(
      _Matrix4.#createEmpty(),
      fieldOfViewRadians,
      aspectRatio,
      near,
      far
    );
  }
  /**
   * Writes a perspective projection matrix to the provided output buffer.
   *
   * The output buffer is updated in place and returned without allocating a new matrix.
   *
   * @param {Float32Array} out                - Output 4x4 matrix buffer.
   * @param {number}       fieldOfViewRadians - Vertical field of view in radians.
   * @param {number}       aspectRatio        - Viewport width-to-height ratio.
   * @param {number}       near               - Near clipping distance.
   * @param {number}       far                - Far clipping distance.
   * @returns {Float32Array}                  - The provided output buffer.
   * @throws {TypeError}                      - If the output buffer is invalid or any argument is not a finite number.
   * @throws {RangeError}                     - If the projection parameters are invalid or produce non-finite matrix values.
   */
  static writePerspectiveTo(out, fieldOfViewRadians, aspectRatio, near, far) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.writePerspectiveTo` expects out to be `Float32Array(16)`.");
    }
    if (!Number.isFinite(fieldOfViewRadians) || !Number.isFinite(aspectRatio) || !Number.isFinite(near) || !Number.isFinite(far)) {
      throw new TypeError("`Matrix4.writePerspectiveTo` expects finite numeric arguments.");
    }
    if (fieldOfViewRadians <= MATH_CAMERA_LIMITS.MINIMUM_FIELD_OF_VIEW_RADIANS || fieldOfViewRadians >= MATH_CAMERA_LIMITS.MAXIMUM_FIELD_OF_VIEW_RADIANS) {
      throw new RangeError("`Matrix4.writePerspectiveTo` expects `0 < fieldOfViewRadians < Math.PI`.");
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError("`Matrix4.writePerspectiveTo` expects a positive aspect ratio.");
    }
    if (near <= MATH_CAMERA_LIMITS.MINIMUM_NEAR_CLIP_DISTANCE || far <= near) {
      throw new RangeError("`Matrix4.writePerspectiveTo` expects `0 < near < far`.");
    }
    return _Matrix4.#writePerspectiveIntoUnchecked(
      out,
      fieldOfViewRadians,
      aspectRatio,
      near,
      far
    );
  }
  /**
   * Writes an orthographic projection matrix to the provided output buffer.
   *
   * The output buffer is updated in place and returned without allocating a new matrix.
   *
   * @param {Float32Array} out    - Output 4x4 matrix buffer.
   * @param {number}       left   - Left clipping plane.
   * @param {number}       right  - Right clipping plane.
   * @param {number}       bottom - Bottom clipping plane.
   * @param {number}       top    - Top clipping plane.
   * @param {number}       near   - Near clipping distance.
   * @param {number}       far    - Far clipping distance.
   * @returns {Float32Array}      - The provided output buffer.
   * @throws {TypeError}          - If the output buffer or arguments are invalid.
   * @throws {RangeError}         - If the projection bounds or clipping distances are invalid.
   */
  static writeOrthographicTo(out, left, right, bottom, top, near, far) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.writeOrthographicTo` expects out to be `Float32Array(16)`.");
    }
    if (typeof left !== "number" || typeof right !== "number" || typeof bottom !== "number" || typeof top !== "number" || typeof near !== "number" || typeof far !== "number") {
      throw new TypeError("`Matrix4.writeOrthographicTo` expects numeric arguments.");
    }
    if (left === right) {
      throw new RangeError("`Matrix4.writeOrthographicTo` expects `left !== right`.");
    }
    if (bottom === top) {
      throw new RangeError("`Matrix4.writeOrthographicTo` expects `bottom !== top`.");
    }
    if (far <= near) {
      throw new RangeError("`Matrix4.writeOrthographicTo` expects `near < far`.");
    }
    const inverseWidth = MATH_MATRIX_VALUES.UNIT / (right - left);
    const inverseHeight = MATH_MATRIX_VALUES.UNIT / (top - bottom);
    const inverseDepth = MATH_MATRIX_VALUES.UNIT / (near - far);
    out[0] = MATH_ORTHOGRAPHIC.SCALE_NUMERATOR * inverseWidth;
    out[1] = MATH_MATRIX_VALUES.ZERO;
    out[2] = MATH_MATRIX_VALUES.ZERO;
    out[3] = MATH_MATRIX_VALUES.ZERO;
    out[4] = MATH_MATRIX_VALUES.ZERO;
    out[5] = MATH_ORTHOGRAPHIC.SCALE_NUMERATOR * inverseHeight;
    out[6] = MATH_MATRIX_VALUES.ZERO;
    out[7] = MATH_MATRIX_VALUES.ZERO;
    out[8] = MATH_MATRIX_VALUES.ZERO;
    out[9] = MATH_MATRIX_VALUES.ZERO;
    out[10] = MATH_ORTHOGRAPHIC.SCALE_NUMERATOR * inverseDepth;
    out[11] = MATH_MATRIX_VALUES.ZERO;
    out[12] = -(right + left) * inverseWidth;
    out[13] = -(top + bottom) * inverseHeight;
    out[14] = (far + near) * inverseDepth;
    out[15] = MATH_MATRIX_VALUES.UNIT;
    return out;
  }
  /**
   * Creates a translation matrix:
   *
   * [ 1 0 0 translateX ]
   * [ 0 1 0 translateY ]
   * [ 0 0 1 translateZ ]
   * [ 0 0 0 1          ]
   *
   * @param {number} translateX - Translation along X axis.
   * @param {number} translateY - Translation along Y axis.
   * @param {number} translateZ - Translation along Z axis.
   * @returns {Float32Array}    - A new translation matrix.
   */
  static createTranslation(translateX, translateY, translateZ) {
    if (typeof translateX !== "number" || typeof translateY !== "number" || typeof translateZ !== "number") {
      throw new TypeError("`Matrix4.createTranslation` expects numeric arguments.");
    }
    const out = _Matrix4.createIdentity();
    out[12] = translateX;
    out[13] = translateY;
    out[14] = translateZ;
    return out;
  }
  /**
   * Creates a rotation matrix around the X axis:
   *
   * [ 1 0         0        0 ]
   * [ 0 cosAngle -sinAngle 0 ]
   * [ 0 sinAngle  cosAngle 0 ]
   * [ 0 0         0        1 ]
   *
   * @param {number} angleRadians - Angle in radians.
   * @returns {Float32Array}      - A new rotation matrix.
   */
  static createRotationX(angleRadians) {
    if (typeof angleRadians !== "number") {
      throw new TypeError("`Matrix4.createRotationX` expects a numeric argument.");
    }
    const cosAngle = Math.cos(angleRadians);
    const sinAngle = Math.sin(angleRadians);
    const out = _Matrix4.#createEmpty();
    out[0] = 1;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    out[4] = 0;
    out[5] = cosAngle;
    out[6] = sinAngle;
    out[7] = 0;
    out[8] = 0;
    out[9] = -sinAngle;
    out[10] = cosAngle;
    out[11] = 0;
    out[12] = 0;
    out[13] = 0;
    out[14] = 0;
    out[15] = 1;
    return out;
  }
  /**
   * Creates a rotation matrix around the Y axis:
   *
   * [  cosAngle 0 sinAngle 0 ]
   * [  0        1 0        0 ]
   * [ -sinAngle 0 cosAngle 0 ]
   * [  0        0 0        1 ]
   *
   * @param {number} angleRadians - Angle in radians.
   * @returns {Float32Array}      - A new rotation matrix.
   */
  static createRotationY(angleRadians) {
    if (typeof angleRadians !== "number") {
      throw new TypeError("`Matrix4.createRotationY` expects a numeric argument.");
    }
    const cosAngle = Math.cos(angleRadians);
    const sinAngle = Math.sin(angleRadians);
    const out = _Matrix4.#createEmpty();
    out[0] = cosAngle;
    out[1] = 0;
    out[2] = -sinAngle;
    out[3] = 0;
    out[4] = 0;
    out[5] = 1;
    out[6] = 0;
    out[7] = 0;
    out[8] = sinAngle;
    out[9] = 0;
    out[10] = cosAngle;
    out[11] = 0;
    out[12] = 0;
    out[13] = 0;
    out[14] = 0;
    out[15] = 1;
    return out;
  }
  /**
   * Creates a rotation matrix around the Z axis:
   *
   * [ cosAngle -sinAngle 0 0 ]
   * [ sinAngle  cosAngle 0 0 ]
   * [ 0         0        1 0 ]
   * [ 0         0        0 1 ]
   *
   * @param {number} angleRadians - Angle in radians.
   * @returns {Float32Array}      - A new rotation matrix.
   */
  static createRotationZ(angleRadians) {
    if (typeof angleRadians !== "number") {
      throw new TypeError("`Matrix4.createRotationZ` expects a numeric argument.");
    }
    const cosAngle = Math.cos(angleRadians);
    const sinAngle = Math.sin(angleRadians);
    const out = _Matrix4.#createEmpty();
    out[0] = cosAngle;
    out[1] = sinAngle;
    out[2] = 0;
    out[3] = 0;
    out[4] = -sinAngle;
    out[5] = cosAngle;
    out[6] = 0;
    out[7] = 0;
    out[8] = 0;
    out[9] = 0;
    out[10] = 1;
    out[11] = 0;
    out[12] = 0;
    out[13] = 0;
    out[14] = 0;
    out[15] = 1;
    return out;
  }
  /**
   * Writes a transformation matrix combining translation, Euler rotation and scale.
   *
   * The transformation is calculated as:
   * 'M = T * Rz * Ry * Rx * S'
   *
   * Where:
   * M  - final transformation matrix
   * T  - translation matrix
   * Rx - rotation matrix around the X axis
   * Ry - rotation matrix around the Y axis
   * Rz - rotation matrix around the Z axis
   * S  - scale matrix
   *
   * For a point, the transformations are applied in reverse order:
   * 'S -> Rx -> Ry -> Rz -> T'
   *
   * This happens because 'Matrix4' uses column vectors and applies the rightmost transformation first.
   *
   * This means that a point is transformed in the following sequence:
   * 1). scaled along its local X, Y and Z axes
   * 2). rotated around X
   * 3). rotated around Y
   * 4). rotated around Z
   * 5). translated to its final position
   *
   * The combined Euler rotation is 'R = Rz * Ry * Rx' using the following abbreviations:
   * 'cx, sx' - cosine and sine of rotation X
   * 'cy, sy' - cosine and sine of rotation Y
   * 'cz, sz' - cosine and sine of rotation Z
   *
   * The resulting 3x3 rotation part is:
   *
   * [ cz*cy   cz*sy*sx - sz*cx   cz*sy*cx + sz*sx ]
   * [ sz*cy   sz*sy*sx + cz*cx   sz*sy*cx - cz*sx ]
   * [ -sy     cy*sx              cy*cx            ]
   *
   * Each rotation column is multiplied by the corresponding scale value and
   * translation is stored in the last column, producing this affine 4x4 matrix:
   *
   * column 0: [ (rotation00 * scaleX), (rotation10 * scaleX), (rotation20 * scaleX) , 0 ]
   * column 1: [ (rotation01 * scaleY), (rotation11 * scaleY), (rotation21 * scaleY) , 0 ]
   * column 2: [ (rotation02 * scaleZ), (rotation12 * scaleZ), (rotation22 * scaleZ) , 0 ]
   * column 3: [ translateX,            translateY,            translateZ,             1 ]
   *
   * Writes directly to the output buffer without intermediate matrix allocations.
   *
   * @param {Float32Array} out        - Output 4x4 matrix buffer.
   * @param {number}       translateX - Translation along X axis.
   * @param {number}       translateY - Translation along Y axis.
   * @param {number}       translateZ - Translation along Z axis.
   * @param {number}       rotationX  - Rotation around X axis in radians.
   * @param {number}       rotationY  - Rotation around Y axis in radians.
   * @param {number}       rotationZ  - Rotation around Z axis in radians.
   * @param {number}       scaleX     - Scale along X axis.
   * @param {number}       scaleY     - Scale along Y axis.
   * @param {number}       scaleZ     - Scale along Z axis.
   * @returns {Float32Array}          - The provided output buffer.
   * @throws {TypeError}              - If the output buffer or arguments are invalid.
   */
  static writeTransformationTo(out, translateX, translateY, translateZ, rotationX, rotationY, rotationZ, scaleX, scaleY, scaleZ) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.writeTransformationTo` expects out to be `Float32Array(16)`.");
    }
    if (typeof translateX !== "number" || typeof translateY !== "number" || typeof translateZ !== "number" || typeof rotationX !== "number" || typeof rotationY !== "number" || typeof rotationZ !== "number" || typeof scaleX !== "number" || typeof scaleY !== "number" || typeof scaleZ !== "number") {
      throw new TypeError("`Matrix4.writeTransformationTo` expects numeric arguments.");
    }
    const cosX = Math.cos(rotationX);
    const sinX = Math.sin(rotationX);
    const cosY = Math.cos(rotationY);
    const sinY = Math.sin(rotationY);
    const cosZ = Math.cos(rotationZ);
    const sinZ = Math.sin(rotationZ);
    const rotation00 = cosZ * cosY;
    const rotation01 = cosZ * sinY * sinX - sinZ * cosX;
    const rotation02 = cosZ * sinY * cosX + sinZ * sinX;
    const rotation10 = sinZ * cosY;
    const rotation11 = sinZ * sinY * sinX + cosZ * cosX;
    const rotation12 = sinZ * sinY * cosX - cosZ * sinX;
    const rotation20 = -sinY;
    const rotation21 = cosY * sinX;
    const rotation22 = cosY * cosX;
    return _Matrix4.#writeAffineTo(
      out,
      translateX,
      translateY,
      translateZ,
      rotation00,
      rotation01,
      rotation02,
      rotation10,
      rotation11,
      rotation12,
      rotation20,
      rotation21,
      rotation22,
      scaleX,
      scaleY,
      scaleZ
    );
  }
  /**
   * Writes 'T * R * S' using a nonzero quaternion in (x, y, z, w) order.
   * The rotation is independent of the quaternion's length and sign.
   * No temporary matrices or quaternions are allocated.
   *
   * @param {Float32Array} out        - Destination in column-major order.
   * @param {number}       translateX - Translation along X.
   * @param {number}       translateY - Translation along Y.
   * @param {number}       translateZ - Translation along Z.
   * @param {Quaternion}   rotation   - Rotation, left unchanged.
   * @param {number}       scaleX     - Scale along X.
   * @param {number}       scaleY     - Scale along Y.
   * @param {number}       scaleZ     - Scale along Z.
   * @returns {Float32Array}          - The supplied destination.
   * @throws {TypeError}              - If the buffer or rotation is invalid or a component is not finite.
   * @throws {RangeError}             - If the rotation has zero length or translation or scale overflows Float32.
   */
  static writeQuaternionTransformationTo(out, translateX, translateY, translateZ, rotation, scaleX, scaleY, scaleZ) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.writeQuaternionTransformationTo` expects out to be `Float32Array(16)`.");
    }
    if (!(rotation instanceof Quaternion)) {
      throw new TypeError("`Matrix4.writeQuaternionTransformationTo` expects a Quaternion rotation.");
    }
    _Matrix4.#assertFloat32Component(translateX);
    _Matrix4.#assertFloat32Component(translateY);
    _Matrix4.#assertFloat32Component(translateZ);
    _Matrix4.#assertFloat32Component(scaleX);
    _Matrix4.#assertFloat32Component(scaleY);
    _Matrix4.#assertFloat32Component(scaleZ);
    const { x, y, z, w } = rotation;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)) {
      throw new TypeError("Quaternion components must be finite numbers.");
    }
    const magnitude = Math.max(Math.abs(x), Math.abs(y), Math.abs(z), Math.abs(w));
    if (magnitude === MATH_COMMON_VALUES.ZERO) {
      throw new RangeError("A zero-length quaternion cannot represent a rotation.");
    }
    const qx = x / magnitude;
    const qy = y / magnitude;
    const qz = z / magnitude;
    const qw = w / magnitude;
    const squaredLength = qx * qx + qy * qy + qz * qz + qw * qw;
    const doubleX = (qx + qx) / squaredLength;
    const doubleY = (qy + qy) / squaredLength;
    const doubleZ = (qz + qz) / squaredLength;
    const xx = qx * doubleX;
    const xy = qx * doubleY;
    const xz = qx * doubleZ;
    const yy = qy * doubleY;
    const yz = qy * doubleZ;
    const zz = qz * doubleZ;
    const wx = qw * doubleX;
    const wy = qw * doubleY;
    const wz = qw * doubleZ;
    const rotation00 = MATH_MATRIX_VALUES.UNIT - (yy + zz);
    const rotation01 = xy - wz;
    const rotation02 = xz + wy;
    const rotation10 = xy + wz;
    const rotation11 = MATH_MATRIX_VALUES.UNIT - (xx + zz);
    const rotation12 = yz - wx;
    const rotation20 = xz - wy;
    const rotation21 = yz + wx;
    const rotation22 = MATH_MATRIX_VALUES.UNIT - (xx + yy);
    return _Matrix4.#writeAffineTo(
      out,
      translateX,
      translateY,
      translateZ,
      rotation00,
      rotation01,
      rotation02,
      rotation10,
      rotation11,
      rotation12,
      rotation20,
      rotation21,
      rotation22,
      scaleX,
      scaleY,
      scaleZ
    );
  }
  /**
   * Checks a translation or scale component before conversion to 'Float32'.
   *
   * @param {number} value - Component supplied by the caller.
   * @throws {TypeError}   - If the component is not a finite number.
   * @throws {RangeError}  - If the component overflows Float32.
   * @private
   */
  static #assertFloat32Component(value) {
    if (!Number.isFinite(value)) {
      throw new TypeError("Translation and scale components must be finite numbers.");
    }
    if (!Number.isFinite(Math.fround(value))) {
      throw new RangeError("Translation and scale components must remain finite after conversion to Float32.");
    }
  }
  /**
   * Writes the scaled rotation columns and translation shared by both TRS methods.
   *
   * @param {Float32Array} out        - Destination in column-major order.
   * @param {number}       translateX - Translation along X.
   * @param {number}       translateY - Translation along Y.
   * @param {number}       translateZ - Translation along Z.
   * @param {number}       rotation00 - Rotation at row 0, column 0.
   * @param {number}       rotation01 - Rotation at row 0, column 1.
   * @param {number}       rotation02 - Rotation at row 0, column 2.
   * @param {number}       rotation10 - Rotation at row 1, column 0.
   * @param {number}       rotation11 - Rotation at row 1, column 1.
   * @param {number}       rotation12 - Rotation at row 1, column 2.
   * @param {number}       rotation20 - Rotation at row 2, column 0.
   * @param {number}       rotation21 - Rotation at row 2, column 1.
   * @param {number}       rotation22 - Rotation at row 2, column 2.
   * @param {number}       scaleX     - Scale along X.
   * @param {number}       scaleY     - Scale along Y.
   * @param {number}       scaleZ     - Scale along Z.
   * @returns {Float32Array}          - The supplied destination.
   * @private
   */
  static #writeAffineTo(out, translateX, translateY, translateZ, rotation00, rotation01, rotation02, rotation10, rotation11, rotation12, rotation20, rotation21, rotation22, scaleX, scaleY, scaleZ) {
    out[0] = rotation00 * scaleX;
    out[1] = rotation10 * scaleX;
    out[2] = rotation20 * scaleX;
    out[3] = MATH_MATRIX_VALUES.ZERO;
    out[4] = rotation01 * scaleY;
    out[5] = rotation11 * scaleY;
    out[6] = rotation21 * scaleY;
    out[7] = MATH_MATRIX_VALUES.ZERO;
    out[8] = rotation02 * scaleZ;
    out[9] = rotation12 * scaleZ;
    out[10] = rotation22 * scaleZ;
    out[11] = MATH_MATRIX_VALUES.ZERO;
    out[12] = translateX;
    out[13] = translateY;
    out[14] = translateZ;
    out[15] = MATH_MATRIX_VALUES.UNIT;
    return out;
  }
  /**
   * Multiplies two 4x4 matrices: 'result = leftMatrix * rightMatrix'.
   *
   * Order matters. With column-vector style, right matrix is applied first.
   *
   * @param {Float32Array} leftMatrix  - Left-hand matrix (4x4).
   * @param {Float32Array} rightMatrix - Right-hand matrix (4x4).
   * @returns {Float32Array}           - A new matrix containing the product.
   */
  static multiply(leftMatrix, rightMatrix) {
    if (!(leftMatrix instanceof Float32Array) || leftMatrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT || !(rightMatrix instanceof Float32Array) || rightMatrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.multiply` expects two 4x4 `Float32Array` matrices.");
    }
    return _Matrix4.#multiplyIntoUnchecked(_Matrix4.#createEmpty(), leftMatrix, rightMatrix);
  }
  /**
   * Multiplies two 4x4 matrices into an existing output matrix:
   * 'out = leftMatrix * rightMatrix'.
   *
   * Notes:
   * - order matters, with column-vector style the right matrix is applied first
   * - out must not be the same object as 'leftMatrix' or 'rightMatrix'
   *
   * @param {Float32Array} out         - Output 4x4 matrix.
   * @param {Float32Array} leftMatrix  - Left-hand matrix (4x4).
   * @param {Float32Array} rightMatrix - Right-hand matrix (4x4).
   * @returns {Float32Array}           - The output matrix (out).
   */
  static multiplyTo(out, leftMatrix, rightMatrix) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT || !(leftMatrix instanceof Float32Array) || leftMatrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT || !(rightMatrix instanceof Float32Array) || rightMatrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.multiplyTo` expects three 4x4 `Float32Array` matrices.");
    }
    if (out === leftMatrix || out === rightMatrix) {
      throw new Error("`Matrix4.multiplyTo` does not support in-place multiplication. Use a separate output matrix.");
    }
    return _Matrix4.#multiplyIntoUnchecked(out, leftMatrix, rightMatrix);
  }
  /**
   * Multiplies several matrices in sequence:
   * 'result = m0 * m1 * m2 * ... * mn'
   *
   * Notes:
   * - order matters, with column-vector style, the last matrix is applied first
   * - if no matrices are provided, returns a new identity matrix
   * - if exactly one matrix is provided, returns the same matrix instance (no copy)
   *
   * @param {...Float32Array} matrices - Matrices to multiply, in order.
   * @returns {Float32Array}           - The resulting matrix.
   */
  static multiplyMany(...matrices) {
    if (matrices.length === 0) {
      return _Matrix4.createIdentity();
    }
    for (const matrix of matrices) {
      if (!(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
        throw new TypeError("`Matrix4.multiplyMany` expects the 4x4 `Float32Array` matrices.");
      }
    }
    let result = matrices[0];
    for (let index = 1; index < matrices.length; index += 1) {
      result = _Matrix4.multiply(result, matrices[index]);
    }
    return result;
  }
  /**
   * Transposes a 4x4 matrix by swapping its rows and columns.
   *
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - A new transposed matrix.
   */
  static transpose(matrix) {
    if (!(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.transpose` expects a 4x4 `Float32Array` matrix.");
    }
    return _Matrix4.#transposeIntoUnchecked(_Matrix4.#createEmpty(), matrix);
  }
  /**
   * Transposes a 4x4 matrix into an existing output matrix by swapping rows and columns.
   *
   * Note: out must not be the same object as matrix.
   *
   * @param {Float32Array} out    - Output 4x4 matrix.
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - The output matrix (out).
   */
  static transposeTo(out, matrix) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT || !(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.transposeTo` expects two 4x4 `Float32Array` matrices.");
    }
    if (out === matrix) {
      throw new Error("`Matrix4.transposeTo` does not support in-place transpose. Use a separate output matrix.");
    }
    return _Matrix4.#transposeIntoUnchecked(out, matrix);
  }
  /**
   * Inverts a 4x4 matrix using its adjugate and determinant.
   *
   * A near-zero determinant means the matrix is singular or unsafe to invert.
   *
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - A new inverted matrix.
   */
  static invert(matrix) {
    if (!(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.invert` expects a 4x4 `Float32Array` matrix.");
    }
    return _Matrix4.#invertIntoUnchecked(_Matrix4.#createEmpty(), matrix);
  }
  /**
   * Inverts a 4x4 matrix into an existing output matrix using its adjugate and determinant.
   *
   * A near-zero determinant means the matrix is singular or unsafe to invert.
   *
   * @param {Float32Array} out    - Output 4x4 matrix.
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - The output matrix (out).
   */
  static invertTo(out, matrix) {
    if (!(out instanceof Float32Array) || out.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT || !(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError("`Matrix4.invertTo` expects two 4x4 `Float32Array` matrices.");
    }
    if (out === matrix) {
      throw new Error("`Matrix4.invertTo` does not support in-place inversion.");
    }
    return _Matrix4.#invertIntoUnchecked(out, matrix);
  }
  /**
   * Multiplies two validated 4x4 matrices into out.
   *
   * Assumes public validation already checked matrix types, sizes, and output aliasing.
   *
   * @param {Float32Array} out         - Output 4x4 matrix that will receive the result.
   * @param {Float32Array} leftMatrix  - Left-hand 4x4 matrix.
   * @param {Float32Array} rightMatrix - Right-hand 4x4 matrix.
   * @returns {Float32Array}           - The output matrix (out).
   * @private
   */
  static #multiplyIntoUnchecked(out, leftMatrix, rightMatrix) {
    for (let columnIndex = 0; columnIndex < MATH_LAYOUT.MATRIX_COLUMN_COUNT; columnIndex += 1) {
      const rightColumnOffset = columnIndex * MATH_LAYOUT.MATRIX_STRIDE;
      for (let rowIndex = 0; rowIndex < MATH_LAYOUT.MATRIX_ROW_COUNT; rowIndex += 1) {
        const resultIndex = rightColumnOffset + rowIndex;
        out[resultIndex] = leftMatrix[0 * MATH_LAYOUT.MATRIX_STRIDE + rowIndex] * rightMatrix[rightColumnOffset + 0] + leftMatrix[1 * MATH_LAYOUT.MATRIX_STRIDE + rowIndex] * rightMatrix[rightColumnOffset + 1] + leftMatrix[2 * MATH_LAYOUT.MATRIX_STRIDE + rowIndex] * rightMatrix[rightColumnOffset + 2] + leftMatrix[3 * MATH_LAYOUT.MATRIX_STRIDE + rowIndex] * rightMatrix[rightColumnOffset + 3];
      }
    }
    return out;
  }
  /**
   * Writes a perspective projection matrix to the provided output buffer.
   *
   * Assumes public method validation already checked the output buffer and projection parameters.
   *
   * @param {Float32Array} out                - Output 4x4 matrix.
   * @param {number}       fieldOfViewRadians - Vertical field of view in radians.
   * @param {number}       aspectRatio        - Viewport width-to-height ratio.
   * @param {number}       near               - Near clipping distance.
   * @param {number}       far                - Far clipping distance.
   * @returns {Float32Array}                  - The output matrix (out).
   * @private
   */
  static #writePerspectiveIntoUnchecked(out, fieldOfViewRadians, aspectRatio, near, far) {
    const inverseDepthRange = MATH_PERSPECTIVE.DEPTH_RANGE_NUMERATOR / (near - far);
    const halfFieldOfViewRadians = fieldOfViewRadians / MATH_PERSPECTIVE.HALF_FIELD_OF_VIEW_DIVISOR;
    const projectionScale = MATH_PERSPECTIVE.PROJECTION_SCALE_NUMERATOR / Math.tan(halfFieldOfViewRadians);
    const horizontalProjectionScale = Math.fround(projectionScale / aspectRatio);
    const verticalProjectionScale = Math.fround(projectionScale);
    const depthScale = Math.fround((far + near) * inverseDepthRange);
    const depthOffset = Math.fround(
      MATH_PERSPECTIVE.Z_RANGE_MULTIPLIER * far * near * inverseDepthRange
    );
    if (!Number.isFinite(horizontalProjectionScale) || !Number.isFinite(verticalProjectionScale) || !Number.isFinite(depthScale) || !Number.isFinite(depthOffset)) {
      throw new RangeError("Perspective projection values must remain finite after conversion to `Float32Array`.");
    }
    out[0] = horizontalProjectionScale;
    out[1] = MATH_MATRIX_VALUES.ZERO;
    out[2] = MATH_MATRIX_VALUES.ZERO;
    out[3] = MATH_MATRIX_VALUES.ZERO;
    out[4] = MATH_MATRIX_VALUES.ZERO;
    out[5] = verticalProjectionScale;
    out[6] = MATH_MATRIX_VALUES.ZERO;
    out[7] = MATH_MATRIX_VALUES.ZERO;
    out[8] = MATH_MATRIX_VALUES.ZERO;
    out[9] = MATH_MATRIX_VALUES.ZERO;
    out[10] = depthScale;
    out[11] = MATH_PERSPECTIVE.W_COMPONENT_SCALE;
    out[12] = MATH_MATRIX_VALUES.ZERO;
    out[13] = MATH_MATRIX_VALUES.ZERO;
    out[14] = depthOffset;
    out[15] = MATH_MATRIX_VALUES.ZERO;
    return out;
  }
  /**
   * Transposes a validated 4x4 matrix into out.
   *
   * Assumes public validation already checked matrix types, sizes, and output aliasing.
   *
   * @param {Float32Array} out    - Output 4x4 matrix, that will receive the result.
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - The output matrix (out).
   * @private
   */
  static #transposeIntoUnchecked(out, matrix) {
    out[0] = matrix[0];
    out[1] = matrix[4];
    out[2] = matrix[8];
    out[3] = matrix[12];
    out[4] = matrix[1];
    out[5] = matrix[5];
    out[6] = matrix[9];
    out[7] = matrix[13];
    out[8] = matrix[2];
    out[9] = matrix[6];
    out[10] = matrix[10];
    out[11] = matrix[14];
    out[12] = matrix[3];
    out[13] = matrix[7];
    out[14] = matrix[11];
    out[15] = matrix[15];
    return out;
  }
  /**
   * Inverts a validated 4x4 matrix into out.
   *
   * Uses the adjugate and determinant, throws when the determinant is too close to zero.
   * Assumes public validation already checked matrix types, sizes, and output aliasing.
   *
   * @param {Float32Array} out    - Output 4x4 matrix, that will receive the result.
   * @param {Float32Array} matrix - Input 4x4 matrix.
   * @returns {Float32Array}      - The output matrix (out).
   * @private
   */
  static #invertIntoUnchecked(out, matrix) {
    const a00 = matrix[0];
    const a01 = matrix[1];
    const a02 = matrix[2];
    const a03 = matrix[3];
    const a10 = matrix[4];
    const a11 = matrix[5];
    const a12 = matrix[6];
    const a13 = matrix[7];
    const a20 = matrix[8];
    const a21 = matrix[9];
    const a22 = matrix[10];
    const a23 = matrix[11];
    const a30 = matrix[12];
    const a31 = matrix[13];
    const a32 = matrix[14];
    const a33 = matrix[15];
    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;
    const determinant = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(determinant) < MATH_MATRIX_INVERSION.MIN_INVERTIBLE_DETERMINANT_ABS) {
      throw new Error("`Matrix4.#invertIntoUnchecked` matrix is not invertible.");
    }
    const inverseDeterminant = MATH_MATRIX_INVERSION.INVERSE_DETERMINANT_NUMERATOR / determinant;
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * inverseDeterminant;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * inverseDeterminant;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * inverseDeterminant;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * inverseDeterminant;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * inverseDeterminant;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * inverseDeterminant;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * inverseDeterminant;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * inverseDeterminant;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * inverseDeterminant;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * inverseDeterminant;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * inverseDeterminant;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * inverseDeterminant;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * inverseDeterminant;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * inverseDeterminant;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * inverseDeterminant;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * inverseDeterminant;
    return out;
  }
  /**
   * Internal helper to create a zero-filled 4x4 matrix.
   *
   * @returns {Float32Array} - A new zero-filled 4x4 matrix (length 16).
   * @private
   */
  static #createEmpty() {
    return new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
  }
};

// core/constants/object3d.js
var OBJECT3D_CHILDREN = Object.freeze({
  NOT_FOUND_INDEX: -1,
  SINGLE_REMOVE_COUNT: 1
});

// core/math/vector3.js
var Vector3 = class _Vector3 {
  /** @type {number} */
  #x;
  /** @type {number} */
  #y;
  /** @type {number} */
  #z;
  /** @type {Function | null} */
  #onChange;
  /**
   * Owner notification for valid writes, independent of the public change listener.
   *
   * @type {Function | null}
   * @private
   */
  #onWrite = null;
  /**
   * @param {number} [x = 0] - X component.
   * @param {number} [y = 0] - Y component.
   * @param {number} [z = 0] - Z component.
   * @param {Function | null} [onChange = null] - Called, when any component changes.
   */
  constructor(x = MATH_VECTOR3_COMPONENTS.ZERO, y = MATH_VECTOR3_COMPONENTS.ZERO, z = MATH_VECTOR3_COMPONENTS.ZERO, onChange = null) {
    if (onChange !== null && typeof onChange !== "function") {
      throw new TypeError("Vector3 constructor expects `onChange` as a function or null.");
    }
    this.#x = MATH_VECTOR3_COMPONENTS.ZERO;
    this.#y = MATH_VECTOR3_COMPONENTS.ZERO;
    this.#z = MATH_VECTOR3_COMPONENTS.ZERO;
    this.#onChange = onChange;
    this.set(x, y, z);
  }
  /**
   * Creates a new (0, 0, 0) vector.
   *
   * @param {Function | null} [onChange = null] - Optional callback invoked, when the vector changes.
   * @param {Function | null} [onWrite = null]  - Called before onChange with a boolean indicating a value change.
   * @returns {Vector3}                         - New vector with all components set to zero.
   * @throws {TypeError}                        - If a supplied listener is neither a function nor null.
   */
  static createZero(onChange = null, onWrite = null) {
    if (onWrite !== null && typeof onWrite !== "function") {
      throw new TypeError("Vector3.createZero expects a function or null for onWrite.");
    }
    const vector = new _Vector3(
      MATH_VECTOR3_COMPONENTS.ZERO,
      MATH_VECTOR3_COMPONENTS.ZERO,
      MATH_VECTOR3_COMPONENTS.ZERO,
      onChange
    );
    vector.#onWrite = onWrite;
    return vector;
  }
  /**
   * Creates a new (1, 1, 1) vector.
   *
   * This value is commonly used as a unit scale vector.
   *
   * @param {Function | null} [onChange = null] - Optional callback invoked, when the vector changes.
   * @returns {Vector3}                         - New vector with all components set to one.
   */
  static createUnitScale(onChange = null) {
    return new _Vector3(
      MATH_VECTOR3_COMPONENTS.UNIT,
      MATH_VECTOR3_COMPONENTS.UNIT,
      MATH_VECTOR3_COMPONENTS.UNIT,
      onChange
    );
  }
  /**
   * @returns {number} - The current X component value.
   */
  get x() {
    return this.#x;
  }
  /**
   * @param {number} value - New X component value.
   */
  set x(value) {
    _Vector3.#assertNumber(value, "x");
    const changed = value !== this.#x;
    if (changed) {
      this.#x = value;
    }
    this.#notifyWrite(changed);
  }
  /**
   * @returns {number} - The current Y component value.
   */
  get y() {
    return this.#y;
  }
  /**
   * @param {number} value - New Y component value.
   */
  set y(value) {
    _Vector3.#assertNumber(value, "y");
    const changed = value !== this.#y;
    if (changed) {
      this.#y = value;
    }
    this.#notifyWrite(changed);
  }
  /**
   * @returns {number} - The current Z component value.
   */
  get z() {
    return this.#z;
  }
  /**
   * @param {number} value - New Z component value.
   */
  set z(value) {
    _Vector3.#assertNumber(value, "z");
    const changed = value !== this.#z;
    if (changed) {
      this.#z = value;
    }
    this.#notifyWrite(changed);
  }
  /**
   * Sets all components at once.
   * Calls onChange at most once.
   *
   * @param {number} x  - New X component value.
   * @param {number} y  - New Y component value.
   * @param {number} z  - New Z component value.
   * @returns {Vector3} - This vector instance (for chaining).
   */
  set(x, y, z) {
    _Vector3.#assertNumber(x, "x");
    _Vector3.#assertNumber(y, "y");
    _Vector3.#assertNumber(z, "z");
    const changed = x !== this.#x || y !== this.#y || z !== this.#z;
    this.#x = x;
    this.#y = y;
    this.#z = z;
    this.#notifyWrite(changed);
    return this;
  }
  /**
   * Copies components from another `Vector3`.
   *
   * @param {Vector3} other - Source vector to copy components from.
   * @returns {Vector3}     - This vector instance after copying components from the source vector (for chaining).
   */
  copyFrom(other) {
    if (!(other instanceof _Vector3)) {
      throw new TypeError("Vector3.copyFrom expects a Vector3 instance.");
    }
    return this.set(other.x, other.y, other.z);
  }
  /**
   * Sets or clears the 'onChange' callback.
   *
   * @param {Function | null} onChange - Callback invoked, when any component changes or null to disable the change notifications.
   * @returns {Vector3}                - This vector instance (for chaining).
   */
  setOnChange(onChange) {
    if (onChange !== null && typeof onChange !== "function") {
      throw new TypeError("Vector3.setOnChange expects a function or null.");
    }
    this.#onChange = onChange;
    return this;
  }
  /**
   * Notify the owner even when an assignment repeats the current value.
   *
   * @param {boolean} changed - Whether any component changed.
   * @private
   */
  #notifyWrite(changed) {
    if (this.#onWrite) {
      this.#onWrite(changed);
    }
    if (changed && this.#onChange) {
      this.#onChange();
    }
  }
  /**
   * @param {number} value - Value to validate (must be a number and not NaN).
   * @param {string} name  - Component name used in error messages.
   * @private
   */
  static #assertNumber(value, name) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new TypeError(`Vector3 component "${name}" must be a valid number.`);
    }
  }
};

// core/scene/object3d.js
var Object3D = class _Object3D {
  /**
   * Local position relative to the parent.
   *
   * @type {Vector3}
   */
  #position;
  /**
   * Local Euler rotation relative to the parent, in radians.
   *
   * @type {Vector3}
   */
  #rotation;
  /**
   * Owned rotation storage allocated on the first quaternion assignment.
   *
   * @type {Quaternion | null}
   * @private
   */
  #quaternion = null;
  /**
   * Selects quaternion rotation while preserving the last Euler angles.
   *
   * @type {boolean}
   * @private
   */
  #usesQuaternion = false;
  /**
   * Local scale relative to the parent.
   *
   * @type {Vector3}
   */
  #scale;
  /**
   * Parent object in the scene graph.
   *
   * @type {Object3D | null}
   */
  #parent;
  /**
   * Child objects in the scene graph.
   *
   * @type {Object3D[]}
   */
  #children;
  /**
   * Cached local transformation matrix.
   *
   * Rebuilt only when position, rotation or scale changes.
   *
   * @type {Float32Array}
   */
  #localMatrix;
  /**
   * Cached world transformation matrix.
   *
   * Rebuilt when the local transformation, parent relation or an ancestor's world transformation changes.
   *
   * @type {Float32Array}
   */
  #worldMatrix;
  /**
   * Indicates that the cached local matrix must be rebuilt.
   *
   * @type {boolean}
   */
  #isLocalMatrixDirty = true;
  /**
   * Indicates that the cached world matrix must be rebuilt.
   *
   * @type {boolean}
   */
  #isWorldMatrixDirty = true;
  /**
   * Creates an Object3D with the default local transformation.
   */
  constructor() {
    this.#parent = null;
    this.#children = [];
    this.#localMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    this.#worldMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    _Object3D.#setIdentityMatrix(this.#localMatrix);
    _Object3D.#setIdentityMatrix(this.#worldMatrix);
    this.#position = Vector3.createZero(() => this.#markTransformDirty());
    this.#rotation = Vector3.createZero(null, (changed) => this.#onEulerWrite(changed));
    this.#scale = Vector3.createUnitScale(() => this.#markTransformDirty());
  }
  /**
   * @returns {Vector3} - Local position relative to the parent.
   */
  get position() {
    return this.#position;
  }
  /**
   * Reading these angles leaves the active rotation unchanged.
   * Any valid write selects Euler rotation, even when the assigned value is unchanged.
   *
   * @returns {Vector3} - Last local Euler angles in radians, independent of the quaternion.
   */
  get rotation() {
    return this.#rotation;
  }
  /**
   * Copies a local rotation without retaining the caller's quaternion.
   * The next world matrix update applies the rotation to this object and its descendants.
   *
   * @param {Quaternion} rotation - Nonzero local rotation in (x, y, z, w) order.
   * @returns {Object3D}          - This object.
   * @throws {TypeError}          - If the rotation is not a quaternion.
   * @throws {RangeError}         - If the quaternion has zero length.
   */
  setQuaternion(rotation) {
    const target = this.#quaternion ?? new Quaternion();
    Quaternion.normalize(target, rotation);
    this.#quaternion = target;
    this.#usesQuaternion = true;
    this.#markTransformDirty();
    return this;
  }
  /**
   * Copies the active unit quaternion without exposing mutable rotation storage.
   *
   * @param {Quaternion} out      - Destination, left unchanged in Euler mode.
   * @returns {Quaternion | null} - The destination or null when Euler rotation is active.
   * @throws {TypeError}          - If the destination is not a quaternion.
   */
  copyQuaternionTo(out) {
    if (!(out instanceof Quaternion)) {
      throw new TypeError("'Object3D.copyQuaternionTo' expects a 'Quaternion' destination.");
    }
    if (!this.#usesQuaternion) {
      return null;
    }
    const { x, y, z, w } = this.#quaternion;
    return out.set(x, y, z, w);
  }
  /**
   * @returns {Vector3} - Local scale relative to the parent.
   */
  get scale() {
    return this.#scale;
  }
  /**
   * @returns {Object3D | null} - Parent object or null for a root object.
   */
  get parent() {
    return this.#parent;
  }
  /**
   * @returns {Object3D[]} - Child objects.
   */
  get children() {
    return this.#children;
  }
  /**
   * @returns {Float32Array} - Cached world transformation matrix.
   */
  get worldMatrix() {
    return this.#worldMatrix;
  }
  /**
   * Attaches a child to this object.
   *
   * Reparents the child when it already belongs to another parent.
   *
   * @param {Object3D} child - Child object to attach.
   * @throws {TypeError}     - If the child is not an Object3D instance.
   */
  add(child) {
    if (!(child instanceof _Object3D)) {
      throw new TypeError("Object3D.add expects an Object3D instance.");
    }
    if (child.#parent === this) {
      return;
    }
    if (child.#parent) {
      child.#parent.remove(child);
    }
    child.#parent = this;
    child.#isWorldMatrixDirty = true;
    this.#children.push(child);
  }
  /**
   * Detaches a child from this object.
   *
   * Does nothing when the child is not attached.
   *
   * @param {Object3D} child - Child object to detach.
   * @throws {TypeError}     - If the child is not an Object3D instance.
   */
  remove(child) {
    if (!(child instanceof _Object3D)) {
      throw new TypeError("Object3D.remove expects an Object3D instance.");
    }
    const index = this.#children.indexOf(child);
    if (index === OBJECT3D_CHILDREN.NOT_FOUND_INDEX) {
      return;
    }
    this.#children.splice(index, OBJECT3D_CHILDREN.SINGLE_REMOVE_COUNT);
    child.#parent = null;
    child.#isWorldMatrixDirty = true;
  }
  /**
   * Updates world matrices for this object and its descendants.
   *
   * @param {Float32Array | null | Object} inputMatrix            - Parent world matrix or options object.
   * @param {Float32Array | null} [inputMatrix.parentWorldMatrix] - Parent world matrix override, or null for the root.
   * @returns {void}
   * @throws {TypeError} - If the resolved parent world matrix is invalid.
   */
  updateWorldMatrix(inputMatrix) {
    let resolvedParentWorldMatrix = inputMatrix;
    if (inputMatrix !== null && typeof inputMatrix === "object" && !(inputMatrix instanceof Float32Array)) {
      resolvedParentWorldMatrix = "parentWorldMatrix" in inputMatrix ? inputMatrix.parentWorldMatrix : null;
    }
    if (resolvedParentWorldMatrix !== null && !(resolvedParentWorldMatrix instanceof Float32Array)) {
      throw new TypeError("`Object3D.updateWorldMatrix` expects `Float32Array` or null.");
    }
    this.#updateWorldMatrixRecursive(resolvedParentWorldMatrix, false);
  }
  /**
   * Visits this object and all descendants in depth-first order.
   *
   * @param {function(Object3D): void} callback - Visitor callback.
   * @throws {TypeError}                        - If the callback is not a function.
   */
  traverse(callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Object3D.traverse expects a function callback.");
    }
    callback(this);
    for (let index = 0; index < this.#children.length; index += 1) {
      this.#children[index].traverse(callback);
    }
  }
  /**
   * Selects the stored Euler angles on an explicit write to the rotation vector.
   *
   * @param {boolean} changed - Whether the Euler components changed.
   * @private
   */
  #onEulerWrite(changed) {
    if (changed || this.#usesQuaternion) {
      this.#usesQuaternion = false;
      this.#markTransformDirty();
    }
  }
  /**
   * Marks the cached local and world matrices for recomputation.
   *
   * @private
   */
  #markTransformDirty() {
    this.#isLocalMatrixDirty = true;
    this.#isWorldMatrixDirty = true;
  }
  /**
   * Updates the cached world matrix and propagates changes to descendants.
   *
   * @param {Float32Array | null} parentWorldMatrix - Parent world matrix, or null for the root.
   * @param {boolean} parentWorldDirty              - Whether the parent world matrix changed in this update pass.
   * @private
   */
  #updateWorldMatrixRecursive(parentWorldMatrix, parentWorldDirty) {
    if (this.#isLocalMatrixDirty) {
      this.#updateLocalMatrix();
      this.#isLocalMatrixDirty = false;
      this.#isWorldMatrixDirty = true;
    }
    const shouldUpdateWorld = this.#isWorldMatrixDirty || parentWorldDirty;
    if (shouldUpdateWorld) {
      if (parentWorldMatrix !== null) {
        Matrix4.multiplyTo(this.#worldMatrix, parentWorldMatrix, this.#localMatrix);
      } else {
        this.#worldMatrix.set(this.#localMatrix);
      }
    }
    for (let index = 0; index < this.#children.length; index += 1) {
      this.#children[index].#updateWorldMatrixRecursive(this.#worldMatrix, shouldUpdateWorld);
    }
    this.#isWorldMatrixDirty = false;
  }
  /**
   * Rebuilds the cached local transformation matrix.
   *
   * @private
   */
  #updateLocalMatrix() {
    this.#usesQuaternion === true ? Matrix4.writeQuaternionTransformationTo(
      this.#localMatrix,
      this.#position.x,
      this.#position.y,
      this.#position.z,
      this.#quaternion,
      this.#scale.x,
      this.#scale.y,
      this.#scale.z
    ) : Matrix4.writeTransformationTo(
      this.#localMatrix,
      this.#position.x,
      this.#position.y,
      this.#position.z,
      this.#rotation.x,
      this.#rotation.y,
      this.#rotation.z,
      this.#scale.x,
      this.#scale.y,
      this.#scale.z
    );
  }
  /**
   * Writes an identity matrix into an existing buffer.
   *
   * Used to keep matrix caches valid before the first update.
   *
   * @param {Float32Array} out - Output 4x4 matrix buffer.
   * @private
   */
  static #setIdentityMatrix(out) {
    out.fill(MATH_MATRIX_VALUES.ZERO);
    out[0] = MATH_MATRIX_VALUES.UNIT;
    out[5] = MATH_MATRIX_VALUES.UNIT;
    out[10] = MATH_MATRIX_VALUES.UNIT;
    out[15] = MATH_MATRIX_VALUES.UNIT;
  }
};

// core/constants/mesh.js
var MESH_DEFAULTS = Object.freeze({
  OWNS_GEOMETRY: true,
  OWNS_MATERIAL: true
});

// core/constants/geometry.js
var GEOMETRY_DIRECTIONS = Object.freeze({
  POSITIVE_X: Object.freeze([1, 0, 0]),
  NEGATIVE_X: Object.freeze([-1, 0, 0]),
  POSITIVE_Y: Object.freeze([0, 1, 0]),
  NEGATIVE_Y: Object.freeze([0, -1, 0]),
  POSITIVE_Z: Object.freeze([0, 0, 1]),
  NEGATIVE_Z: Object.freeze([0, 0, -1])
});
var GEOMETRY_LAYOUT = Object.freeze({
  POSITION_COMPONENT_COUNT: MATH_LAYOUT.VECTOR3_ELEMENT_COUNT,
  NORMAL_COMPONENT_COUNT: MATH_LAYOUT.VECTOR3_ELEMENT_COUNT,
  COLOR_COMPONENT_COUNT: 3,
  UV_COMPONENT_COUNT: 2,
  TRIANGLE_INDEX_COUNT: 3,
  LINE_INDEX_COUNT: 2
});
var GEOMETRY_COLOR_INDEXES = Object.freeze({
  RED: 0,
  GREEN: 1,
  BLUE: 2
});
var GEOMETRY_UV_INDEXES = Object.freeze({ U: 0, V: 1 });
var GEOMETRY_TRIANGLE_INDEXES = Object.freeze({
  FIRST: 0,
  SECOND: 1,
  THIRD: 2
});
var GEOMETRY_GRID = Object.freeze({
  VERTEX_INCREMENT: 1,
  NEXT_VERTEX_OFFSET: 1,
  CENTER_OFFSET: 0.5
});
var GEOMETRY_UV = Object.freeze({ CENTER: 0.5, V_FLIP_BASE: 1 });
var GEOMETRY_SIZES = Object.freeze({
  HALF_SIZE_DIVISOR: 2,
  DOUBLE_SIZE_MULTIPLIER: 2
});
var GEOMETRY_ANGLES = Object.freeze({ FULL_TURN: Math.PI * 2 });
var GEOMETRY_DEFAULTS = Object.freeze({
  COLORS: null,
  UVS: null,
  NORMALS: null,
  WIREFRAME_INDICES: null,
  CAPPED: true
});
var GEOMETRY_DEFAULT_VERTEX_COLOR = Object.freeze([1, 1, 1]);
var DEFAULT_VERTEX_COLOR = new Float32Array(GEOMETRY_DEFAULT_VERTEX_COLOR);
var GEOMETRY_BUFFER_LAYOUT = Object.freeze({
  POSITION_ATTRIBUTE_LOCATION: 0,
  COLOR_ATTRIBUTE_LOCATION: 1,
  UV_ATTRIBUTE_LOCATION: 2,
  ATTRIBUTE_NORMALIZED: false,
  ATTRIBUTE_NO_STRIDE: 0,
  ATTRIBUTE_NO_OFFSET: 0,
  NORMAL_ATTRIBUTE_LOCATION: 3,
  MODULO_ALIGNED_VALUE: 0,
  POSITION_START_INDEX: 0,
  EMPTY_BOUND_COMPONENT: 0,
  BOUND_MIN_INIT: Number.POSITIVE_INFINITY,
  BOUND_MAX_INIT: Number.NEGATIVE_INFINITY
});
var GEOMETRY_ERRORS = Object.freeze({
  INVALID_PRIMITIVE: "Geometry expects the primitive options to use known primitive constants."
});
var PRIMITIVE_TRIANGLES = "triangles";
var PRIMITIVE_LINES = "lines";
var PRIMITIVE_LINE_STRIP = "line_strip";
var PRIMITIVE_LINE_LOOP = "line_loop";
var PRIMITIVE_POINTS = "points";
var GEOMETRY_PRIMITIVE_DEFAULTS = Object.freeze({
  SOLID_PRIMITIVE: PRIMITIVE_TRIANGLES,
  WIREFRAME_PRIMITIVE: PRIMITIVE_LINES
});
var GEOMETRY_LIMITS = Object.freeze({ MIN_LINE_STRIP_INDEX_COUNT: 2 });
var SUPPORTED_PRIMITIVES = /* @__PURE__ */ new Set([
  PRIMITIVE_TRIANGLES,
  PRIMITIVE_LINES,
  PRIMITIVE_LINE_STRIP,
  PRIMITIVE_LINE_LOOP,
  PRIMITIVE_POINTS
]);

// core/geometry/geometry.js
var Geometry = class _Geometry {
  /**
   * WebGL2 rendering context used to create and manage GPU resources.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Shared lifecycle state of the underlying WebGL rendering context.
   *
   * @type {WebGLContextState}
   * @private
   */
  #state;
  /**
   * Private copies of vertex attributes and indices retained for GPU resource restoration.
   *
   * @type {GeometrySource | null}
   * @private
   */
  #source;
  /**
   * Vertex array object and buffers from the last successful upload.
   * Replaced on the first bind after context restoration.
   *
   * @type {GeometryResources | null}
   * @private
   */
  #resources = null;
  /**
   * Number of indices in the solid index buffer.
   *
   * @type {number}
   * @private
   */
  #solidIndexCount;
  /**
   * Number of indices in the wireframe index buffer.
   *
   * @type {number}
   * @private
   */
  #wireframeIndexCount;
  /**
   * Index component type used for solid rendering.
   *
   * @type {number}
   * @private
   */
  #solidIndexComponentType;
  /**
   * Index component type used for wireframe rendering.
   *
   * @type {number}
   * @private
   */
  #wireframeIndexComponentType;
  /**
   * Local-space AABB minimum.
   *
   * @type {Float32Array}
   * @private
   */
  #boundingBoxMin;
  /**
   * Local-space AABB maximum.
   *
   * @type {Float32Array}
   * @private
   */
  #boundingBoxMax;
  /**
   * Indicates whether this geometry instance has been disposed.
   * Disposed geometries must not be used for rendering.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * Solid primitive type, used for rendering (triangles, lines, points, etc...).
   *
   * @type {string}
   * @private
   */
  #solidPrimitive;
  /**
   * Wireframe primitive type, used for rendering (lines, points, etc...).
   *
   * @type {string}
   * @private
   */
  #wireframePrimitive;
  /**
   * @param {WebGL2RenderingContext} webglContext        - WebGL2 rendering context used to create and manage the GPU resources.
   * @param {Float32Array} positions                     - [x, y, z] triples.
   * @param {Float32Array | null} colors                 - [red, green, blue] triples or null.
   * @param {Uint16Array | Uint32Array} indicesSolid     - Indices for solid triangles.
   * @param {Uint16Array | Uint32Array} indicesWireframe - Indices for wireframe lines.
   * @param {Float32Array | null} [uvs = null]           - [u, v] pairs or null.
   * @param {Float32Array | null} [normals = null]       - [x, y, z] triples or null.
   * @param {GeometryPrimitiveOptions | null} [options]  - Primitive overrides.
   */
  constructor(webglContext, positions, colors, indicesSolid, indicesWireframe, uvs = null, normals = null, options = null) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError("Geometry expects a WebGL2RenderingContext.");
    }
    if (!(positions instanceof Float32Array)) {
      throw new TypeError("Geometry expects positions as Float32Array.");
    }
    if (colors !== null && !(colors instanceof Float32Array)) {
      throw new TypeError("Geometry expects colors as Float32Array or null.");
    }
    if (uvs !== null && !(uvs instanceof Float32Array)) {
      throw new TypeError("Geometry expects uvs as Float32Array or null.");
    }
    if (normals !== null && !(normals instanceof Float32Array)) {
      throw new TypeError("Geometry expects normals as Float32Array or null.");
    }
    if (!_Geometry.#isSupportedIndexArray(indicesSolid) || !_Geometry.#isSupportedIndexArray(indicesWireframe)) {
      throw new TypeError("Geometry expects indices as Uint16Array or Uint32Array.");
    }
    if (options !== null && (typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options))) {
      throw new TypeError("Geometry expects options as a plain object or null.");
    }
    const {
      solidPrimitive = GEOMETRY_PRIMITIVE_DEFAULTS.SOLID_PRIMITIVE,
      wireframePrimitive = GEOMETRY_PRIMITIVE_DEFAULTS.WIREFRAME_PRIMITIVE
    } = options || {};
    _Geometry.#assertPrimitiveName(solidPrimitive);
    _Geometry.#assertPrimitiveName(wireframePrimitive);
    this.#validateAttributeSizes(positions, colors, uvs, normals);
    this.#validateIndexSizes(indicesSolid, indicesWireframe, solidPrimitive, wireframePrimitive);
    this.#webglContext = webglContext;
    this.#solidIndexCount = indicesSolid.length;
    this.#wireframeIndexCount = indicesWireframe.length;
    this.#solidIndexComponentType = _Geometry.#resolveIndexComponentType(webglContext, indicesSolid);
    this.#wireframeIndexComponentType = _Geometry.#resolveIndexComponentType(webglContext, indicesWireframe);
    this.#state = WebGLContextState.forContext(webglContext);
    this.#boundingBoxMin = new Float32Array(GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT);
    this.#boundingBoxMax = new Float32Array(GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT);
    this.#solidPrimitive = solidPrimitive;
    this.#wireframePrimitive = wireframePrimitive;
    _Geometry.#writeBoundingBox(positions, this.#boundingBoxMin, this.#boundingBoxMax);
    this.#source = {
      positions: positions.slice(),
      colors: colors ? colors.slice() : null,
      uvs: uvs ? uvs.slice() : null,
      normals: normals ? normals.slice() : null,
      solid: indicesSolid.slice(),
      wireframe: indicesWireframe.slice()
    };
    this.#ensureResources();
  }
  /**
   * Binds the VAO of this geometry.
   */
  bind() {
    this.#assertNotDisposed();
    this.#ensureResources();
    this.#webglContext.bindVertexArray(this.#resources.array);
  }
  /**
   * Binds the appropriate index buffer depending on the wireframe flag.
   *
   * @param {boolean} wireframe - Flag indicating whether the geometry should be drawn in wireframe mode.
   */
  bindIndexBuffer(wireframe) {
    this.#assertNotDisposed();
    this.#ensureResources();
    const buffer = wireframe ? this.#resources.wireframe : this.#resources.solid;
    this.#webglContext.bindBuffer(this.#webglContext.ELEMENT_ARRAY_BUFFER, buffer);
  }
  /**
   * Returns the index count depending on the wireframe flag.
   *
   * @param {boolean} wireframe - Flag indicating whether the geometry should be drawn in wireframe mode.
   * @returns {number}
   */
  getIndexCount(wireframe) {
    this.#assertNotDisposed();
    return wireframe ? this.#wireframeIndexCount : this.#solidIndexCount;
  }
  /**
   * Returns index component type constant used by `drawElements()`.
   * This depends on whether the index buffer is `Uint16Array` or `Uint32Array`.
   *
   * @param {boolean} wireframe - When true, returns wireframe index component type.
   * @returns {number}          - WebGL component type constant.
   */
  getIndexComponentType(wireframe) {
    this.#assertNotDisposed();
    return wireframe ? this.#wireframeIndexComponentType : this.#solidIndexComponentType;
  }
  /**
   * Returns the primitive type for solid or wireframe rendering.
   *
   * @param {boolean} wireframe - When true, returns wireframe primitive type.
   * @returns {string}
   */
  getPrimitive(wireframe) {
    this.#assertNotDisposed();
    return wireframe ? this.#wireframePrimitive : this.#solidPrimitive;
  }
  /**
   * Returns local-space AABB minimum.
   *
   * @returns {Float32Array}
   */
  getBoundingBoxMin() {
    this.#assertNotDisposed();
    return this.#boundingBoxMin;
  }
  /**
   * Returns local-space AABB maximum.
   *
   * @returns {Float32Array}
   */
  getBoundingBoxMax() {
    this.#assertNotDisposed();
    return this.#boundingBoxMax;
  }
  /**
   * Releases all GPU resources owned by this geometry (VAO and buffers).
   * After calling dispose, this geometry instance must not be used for rendering.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    if (this.#resources.generation === this.#state.generation) {
      this.#deleteResources(this.#resources.array, this.#resources.buffers);
    }
    this.#resources = null;
    this.#source = null;
    this.#isDisposed = true;
  }
  /**
   * Build a complete VAO before replacing the handles from the previous generation.
   *
   * @private
   */
  #ensureResources() {
    const generation = this.#state.requireGeneration();
    if (this.#resources && this.#resources.generation === generation) {
      return;
    }
    const buffers = [];
    const context = this.#webglContext;
    const source = this.#source;
    const array = context.createVertexArray();
    if (!array) {
      this.#state.requireGeneration();
      throw new Error("Failed to create vertex array object (VAO).");
    }
    try {
      context.bindVertexArray(array);
      this.#configureAttributes(buffers);
      const solid = this.#uploadBuffer(buffers, context.ELEMENT_ARRAY_BUFFER, source.solid);
      const wireframe = this.#uploadBuffer(buffers, context.ELEMENT_ARRAY_BUFFER, source.wireframe);
      context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, solid);
      context.bindVertexArray(null);
      this.#state.requireGeneration();
      this.#resources = { generation, array, buffers, solid, wireframe };
    } catch (error) {
      this.#deleteResources(array, buffers);
      throw error;
    }
  }
  /**
   * @param {WebGLVertexArrayObject} array - Vertex array being released.
   * @param {WebGLBuffer[]} buffers        - Buffers allocated so far.
   * @private
   */
  #deleteResources(array, buffers) {
    for (const buffer of buffers) {
      this.#webglContext.deleteBuffer(buffer);
    }
    this.#webglContext.deleteVertexArray(array);
  }
  /**
   * Register each allocation before uploading so a failed upload can be rolled back.
   *
   * @param {WebGLBuffer[]} buffers                         - Allocations for the current VAO.
   * @param {number} target                                 - Array or element buffer target.
   * @param {Float32Array | Uint16Array | Uint32Array} data - Stored data for this buffer.
   * @returns {WebGLBuffer}                                 - Uploaded buffer.
   * @private
   */
  #uploadBuffer(buffers, target, data) {
    const context = this.#webglContext;
    const buffer = context.createBuffer();
    if (!buffer) {
      this.#state.requireGeneration();
      if (target === context.ARRAY_BUFFER) {
        throw new Error("Failed to create ARRAY_BUFFER.");
      }
      throw new Error("Failed to create ELEMENT_ARRAY_BUFFER.");
    }
    buffers.push(buffer);
    context.bindBuffer(target, buffer);
    context.bufferData(target, data, context.STATIC_DRAW);
    if (this.#resources && context.getBufferParameter(target, context.BUFFER_SIZE) !== data.byteLength) {
      this.#state.requireGeneration();
      throw new Error("Failed to restore WebGL buffer storage.");
    }
    return buffer;
  }
  /**
   * Checks whether an index array type is supported by `Geometry`.
   *
   * @param {unknown} indices - Value to test.
   * @returns {boolean}       - True if indices is `Uint16Array` or `Uint32Array`.
   * @private
   */
  static #isSupportedIndexArray(indices) {
    return indices instanceof Uint16Array || indices instanceof Uint32Array;
  }
  /**
   * Resolves WebGL index component type constant for the given index array.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 context, that provides constants.
   * @param {Uint16Array | Uint32Array} indices   - Index buffer array.
   * @returns {number}                            - `UNSIGNED_SHORT` or `UNSIGNED_INT`.
   * @private
   */
  static #resolveIndexComponentType(webglContext, indices) {
    return indices instanceof Uint32Array ? webglContext.UNSIGNED_INT : webglContext.UNSIGNED_SHORT;
  }
  /**
   * Validates vertex attribute array sizes (positions, colors, uvs, normals).
   *
   * @param {Float32Array} positions      - Flat array of positions: `[x, y, z] * vertexCount`.
   * @param {Float32Array | null} colors  - Optional flat array of colors: `[red, green, blue] * vertexCount`.
   * @param {Float32Array | null} uvs     - Optional flat array of UVs: `[u, v] * vertexCount`.
   * @param {Float32Array | null} normals - Optional flat array of normals: `[x, y, z] * vertexCount`.
   * @private
   */
  #validateAttributeSizes(positions, colors, uvs, normals) {
    if (positions.length % GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
      throw new Error("Geometry positions length must be a multiple of POSITION_COMPONENT_COUNT.");
    }
    const vertexCount = positions.length / GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    if (colors !== null) {
      if (colors.length % GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
        throw new Error("Geometry colors length must be a multiple of COLOR_COMPONENT_COUNT.");
      }
      const colorVertexCount = colors.length / GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT;
      if (colorVertexCount !== vertexCount) {
        throw new Error("Geometry colors vertex count must match positions vertex count.");
      }
    }
    if (uvs !== null) {
      if (uvs.length % GEOMETRY_LAYOUT.UV_COMPONENT_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
        throw new Error("Geometry uvs length must be a multiple of UV_COMPONENT_COUNT.");
      }
      const uvVertexCount = uvs.length / GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
      if (uvVertexCount !== vertexCount) {
        throw new Error("Geometry uvs vertex count must match positions vertex count.");
      }
    }
    if (normals !== null) {
      if (normals.length % GEOMETRY_LAYOUT.NORMAL_COMPONENT_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
        throw new Error("Geometry normals length must be a multiple of NORMAL_COMPONENT_COUNT.");
      }
      const normalVertexCount = normals.length / GEOMETRY_LAYOUT.NORMAL_COMPONENT_COUNT;
      if (normalVertexCount !== vertexCount) {
        throw new Error("Geometry normals vertex count must match positions vertex count.");
      }
    }
  }
  /**
   * Validates basic index array structure (triangles + lines).
   *
   * @param {Uint16Array | Uint32Array} indicesSolid     - Triangle index buffer data (3 indices per triangle).
   * @param {Uint16Array | Uint32Array} indicesWireframe - Line index buffer data (2 indices per line segment).
   * @private
   */
  #validateIndexSizes(indicesSolid, indicesWireframe, solidPrimitive, wireframePrimitive) {
    _Geometry.#validateIndexSizeForPrimitive(indicesSolid, solidPrimitive, "solid");
    _Geometry.#validateIndexSizeForPrimitive(indicesWireframe, wireframePrimitive, "wireframe");
  }
  /**
   * Validates the index buffer length based on the primitive type.
   *
   * @param {Uint16Array | Uint32Array} indices - Index buffer.
   * @param {string} primitive                  - Primitive type name.
   * @param {string} label                      - Buffer label for error messages.
   * @private
   */
  static #validateIndexSizeForPrimitive(indices, primitive, label) {
    switch (primitive) {
      case PRIMITIVE_TRIANGLES:
        if (indices.length % GEOMETRY_LAYOUT.TRIANGLE_INDEX_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
          throw new Error(`Geometry ${label} indices length must be a multiple of TRIANGLE_INDEX_COMPONENT_COUNT.`);
        }
        return;
      case PRIMITIVE_LINES:
        if (indices.length % GEOMETRY_LAYOUT.LINE_INDEX_COUNT !== GEOMETRY_BUFFER_LAYOUT.MODULO_ALIGNED_VALUE) {
          throw new Error(`Geometry ${label} indices length must be a multiple of LINE_INDEX_COMPONENT_COUNT.`);
        }
        return;
      case PRIMITIVE_LINE_STRIP:
      case PRIMITIVE_LINE_LOOP:
        if (indices.length < GEOMETRY_LIMITS.MIN_LINE_STRIP_INDEX_COUNT) {
          throw new Error(`Geometry ${label} indices length must be at least ${GEOMETRY_LIMITS.MIN_LINE_STRIP_INDEX_COUNT}.`);
        }
        return;
      case PRIMITIVE_POINTS:
        return;
      default:
        throw new Error(GEOMETRY_ERRORS.INVALID_PRIMITIVE);
    }
  }
  /**
   * Validates primitive name.
   *
   * @param {string} value - Primitive name.
   * @private
   */
  static #assertPrimitiveName(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.STRING || !SUPPORTED_PRIMITIVES.has(value)) {
      throw new TypeError(GEOMETRY_ERRORS.INVALID_PRIMITIVE);
    }
  }
  /**
   * Writes local AABB bounds into the provided buffers.
   *
   * @param {Float32Array} positions - Flat vertex positions [x, y, z].
   * @param {Float32Array} outMin    - Output min buffer.
   * @param {Float32Array} outMax    - Output max buffer.
   * @private
   */
  static #writeBoundingBox(positions, outMin, outMax) {
    if (positions.length === GEOMETRY_BUFFER_LAYOUT.POSITION_START_INDEX) {
      outMin[MATH_VECTOR3_INDEXES.X] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      outMin[MATH_VECTOR3_INDEXES.Y] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      outMin[MATH_VECTOR3_INDEXES.Z] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      outMax[MATH_VECTOR3_INDEXES.X] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      outMax[MATH_VECTOR3_INDEXES.Y] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      outMax[MATH_VECTOR3_INDEXES.Z] = GEOMETRY_BUFFER_LAYOUT.EMPTY_BOUND_COMPONENT;
      return;
    }
    let minX = GEOMETRY_BUFFER_LAYOUT.BOUND_MIN_INIT;
    let minY = GEOMETRY_BUFFER_LAYOUT.BOUND_MIN_INIT;
    let minZ = GEOMETRY_BUFFER_LAYOUT.BOUND_MIN_INIT;
    let maxX = GEOMETRY_BUFFER_LAYOUT.BOUND_MAX_INIT;
    let maxY = GEOMETRY_BUFFER_LAYOUT.BOUND_MAX_INIT;
    let maxZ = GEOMETRY_BUFFER_LAYOUT.BOUND_MAX_INIT;
    for (let index = GEOMETRY_BUFFER_LAYOUT.POSITION_START_INDEX; index < positions.length; index += GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT) {
      const x = positions[index + MATH_VECTOR3_INDEXES.X];
      const y = positions[index + MATH_VECTOR3_INDEXES.Y];
      const z = positions[index + MATH_VECTOR3_INDEXES.Z];
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z > maxZ) {
        maxZ = z;
      }
    }
    outMin[MATH_VECTOR3_INDEXES.X] = minX;
    outMin[MATH_VECTOR3_INDEXES.Y] = minY;
    outMin[MATH_VECTOR3_INDEXES.Z] = minZ;
    outMax[MATH_VECTOR3_INDEXES.X] = maxX;
    outMax[MATH_VECTOR3_INDEXES.Y] = maxY;
    outMax[MATH_VECTOR3_INDEXES.Z] = maxZ;
  }
  /**
   * @param {WebGLBuffer[]} buffers - Allocations for the current VAO.
   * @private
   */
  #configureAttributes(buffers) {
    const source = this.#source;
    this.#configureAttribute(
      buffers,
      source.positions,
      GEOMETRY_BUFFER_LAYOUT.POSITION_ATTRIBUTE_LOCATION,
      GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT
    );
    if (source.colors) {
      this.#configureAttribute(
        buffers,
        source.colors,
        GEOMETRY_BUFFER_LAYOUT.COLOR_ATTRIBUTE_LOCATION,
        GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT
      );
    }
    if (source.uvs) {
      this.#configureAttribute(
        buffers,
        source.uvs,
        GEOMETRY_BUFFER_LAYOUT.UV_ATTRIBUTE_LOCATION,
        GEOMETRY_LAYOUT.UV_COMPONENT_COUNT
      );
    }
    if (source.normals) {
      this.#configureAttribute(
        buffers,
        source.normals,
        GEOMETRY_BUFFER_LAYOUT.NORMAL_ATTRIBUTE_LOCATION,
        GEOMETRY_LAYOUT.NORMAL_COMPONENT_COUNT
      );
    }
  }
  /**
   * Connects one vertex buffer to its attribute location in the current VAO.
   *
   * @param {WebGLBuffer[]} buffers - Allocations for the current VAO.
   * @param {Float32Array} data     - Vertex attribute data.
   * @param {number} location       - Shader attribute location.
   * @param {number} componentCount - Components per vertex.
   * @private
   */
  #configureAttribute(buffers, data, location, componentCount) {
    const webglContext = this.#webglContext;
    this.#uploadBuffer(buffers, webglContext.ARRAY_BUFFER, data);
    webglContext.enableVertexAttribArray(location);
    webglContext.vertexAttribPointer(
      location,
      componentCount,
      webglContext.FLOAT,
      GEOMETRY_BUFFER_LAYOUT.ATTRIBUTE_NORMALIZED,
      GEOMETRY_BUFFER_LAYOUT.ATTRIBUTE_NO_STRIDE,
      GEOMETRY_BUFFER_LAYOUT.ATTRIBUTE_NO_OFFSET
    );
  }
  /**
   * @private
   */
  #assertNotDisposed() {
    if (this.#isDisposed) {
      throw new Error("Geometry has been disposed and can no longer be used.");
    }
  }
};

// core/constants/texture2d.js
var TEXTURE2D_MIPMAP_POLICIES = Object.freeze({
  NONE: 0,
  ALWAYS: 1,
  AUTO: 2
});
var TEXTURE2D_DEFAULTS = Object.freeze({
  FLIP_Y: true,
  MIPMAP_POLICY: TEXTURE2D_MIPMAP_POLICIES.AUTO
});
var TEXTURE2D_CROSS_ORIGIN = Object.freeze({
  ANONYMOUS: "anonymous",
  USE_CREDENTIALS: "use-credentials"
});
var TEXTURE2D_PLACEHOLDER = Object.freeze({
  WIDTH: 1,
  HEIGHT: 1
});
var TEXTURE2D_UPLOAD = Object.freeze({
  BASE_MIPMAP_LEVEL: 0,
  BORDER: 0,
  TRUE_AS_INTEGER: 1,
  FALSE_AS_INTEGER: 0
});
var TEXTURE2D_LIMITS = Object.freeze({
  MIN_TEXTURE_UNIT_INDEX: MATH_COMMON_VALUES.ZERO,
  MIN_URL_LENGTH: 1
});
var TEXTURE2D_PLACEHOLDER_PIXEL = new Uint8Array([255, 0, 255, 255]);

// core/constants/material.js
var MATERIAL_ATTRIBUTES = Object.freeze({
  POSITION: GEOMETRY_BUFFER_LAYOUT.POSITION_ATTRIBUTE_LOCATION,
  COLOR: GEOMETRY_BUFFER_LAYOUT.COLOR_ATTRIBUTE_LOCATION,
  UV: GEOMETRY_BUFFER_LAYOUT.UV_ATTRIBUTE_LOCATION,
  NORMAL: GEOMETRY_BUFFER_LAYOUT.NORMAL_ATTRIBUTE_LOCATION
});
var MATERIAL_UNIFORMS = Object.freeze({
  MATRIX: "u_matrix",
  COLOR: "u_color",
  OPACITY: "u_opacity",
  SPECULAR_COLOR: "u_specularColor",
  SPECULAR_STRENGTH: "u_specularStrength",
  SHININESS: "u_shininess"
});
var MATERIAL_OPACITY = Object.freeze({
  MIN: MATH_COMMON_VALUES.ZERO,
  MAX: MATH_COMMON_VALUES.UNIT,
  DEFAULT: MATH_COMMON_VALUES.UNIT
});
var MATERIAL_DEFAULTS = Object.freeze({
  OWNS_SHADER_PROGRAM: false,
  OWNS_GENERATED_SHADER_PROGRAM: true,
  OWNS_TEXTURE: false,
  WIREFRAME_ENABLED: false
});
var MATERIAL_BOOLEAN_FLOATS = Object.freeze({
  FALSE: MATH_COMMON_VALUES.ZERO,
  TRUE: MATH_COMMON_VALUES.UNIT
});
var MATERIAL_SPECULAR_DEFAULTS = Object.freeze({
  STRENGTH: MATH_COMMON_VALUES.UNIT,
  SHININESS: 16
});
var MATERIAL_TEXTURE_UNITS = Object.freeze({
  DEFAULT: MATH_COMMON_VALUES.ZERO,
  MIN: TEXTURE2D_LIMITS.MIN_TEXTURE_UNIT_INDEX
});
var MATERIAL_DEFAULT_COLOR = GEOMETRY_DEFAULT_VERTEX_COLOR;

// core/exception-messages/material.js
var MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  WEBGL_CONTEXT_TYPE: "Material expects a WebGL2RenderingContext.",
  OPTIONS_OBJECT: "Material expects an options object (plain object).",
  OWNERSHIP_TYPE: 'Material option "ownsShaderProgram" must be a boolean.',
  SHADER_PROGRAM_TYPE: "Material expects a ShaderProgram instance.",
  OPACITY_TYPE: "`Material.setOpacity` expects a finite number.",
  OPACITY_RANGE: `Material.setOpacity expects a value in [${MATERIAL_OPACITY.MIN}..${MATERIAL_OPACITY.MAX}].`,
  INSTANCE_DISPOSED: "Material has been disposed and can no longer be used."
});

// core/exception-messages/shader-program.js
var SHADER_PROGRAM_EXCEPTION_MESSAGES = Object.freeze({
  CONTEXT_TYPE: "`ShaderProgram` expects a `WebGL2RenderingContext`.",
  SOURCE_TYPE: "`ShaderProgram` expects vertex and fragment source as strings.",
  ATTRIBUTE_NAME_TYPE: "`ShaderProgram.getAttribLocation` expects attribute name as a string.",
  UNIFORM_NAME_TYPE: "`ShaderProgram.#getUniformLocation` expects a string name.",
  FLOAT_NAME_TYPE: "`ShaderProgram.setFloat` expects uniform name as a string.",
  FLOAT_VALUE_TYPE: "`ShaderProgram.setFloat` expects value as a number.",
  INT_NAME_TYPE: "`ShaderProgram.setInt` expects uniform name as a string.",
  INT_VALUE_TYPE: "`ShaderProgram.setInt` expects an integer value.",
  TEXTURE_NAME_TYPE: "`ShaderProgram.setTexture2D` expects uniform name as a string.",
  TEXTURE_TYPE: "`ShaderProgram.setTexture2D` expects texture as Texture2D.",
  TEXTURE_UNIT_INDEX: "`ShaderProgram.setTexture2D` expects textureUnitIndex as a non-negative integer.",
  VECTOR2_NAME_TYPE: "`ShaderProgram.setVector2` expects uniform name as a string.",
  VECTOR2_TYPE: "`ShaderProgram.setVector2` expects a number[] or Float32Array.",
  VECTOR2_LENGTH: "`ShaderProgram.setVector2` expects exactly 2 components.",
  VECTOR3_NAME_TYPE: "`ShaderProgram.setVector3` expects uniform name as a string.",
  VECTOR3_TYPE: "`ShaderProgram.setVector3` expects a number[] or Float32Array.",
  VECTOR3_LENGTH: "`ShaderProgram.setVector3` expects exactly 3 components.",
  VECTOR4_NAME_TYPE: "`ShaderProgram.setVector4` expects uniform name as a string.",
  VECTOR4_TYPE: "`ShaderProgram.setVector4` expects a number[] or `Float32Array`.",
  VECTOR4_LENGTH: "`ShaderProgram.setVector4` expects exactly 4 components.",
  MATRIX4_NAME_TYPE: "`ShaderProgram.setMatrix4` expects uniform name as a string.",
  MATRIX4_TYPE: "`ShaderProgram.setMatrix4` expects a 4x4 Float32Array.",
  DISPOSED: "`ShaderProgram` has been disposed and can no longer be used.",
  PROGRAM_CREATION: "Failed to create WebGL program.",
  SHADER_CREATION: "Failed to create the WebGL shader.",
  UNKNOWN_LINK_ERROR: "Unknown program link error",
  UNKNOWN_COMPILE_ERROR: "Unknown shader compilation error",
  ATTRIBUTE_NOT_FOUND: (name) => `Attribute "${name}" not found in shader program.`,
  UNIFORM_NOT_FOUND: (name) => `Uniform "${name}" not found in shader program.`,
  PROGRAM_LINK: (infoLog) => `Failed to link program: ${infoLog}`,
  SHADER_COMPILE: (infoLog) => `Failed to compile shader: ${infoLog}`
});

// core/constants/shader-program.js
var SHADER_PROGRAM_LAYOUT = Object.freeze({
  VECTOR2_ELEMENT_COUNT: 2,
  VECTOR4_ELEMENT_COUNT: 4
});
var SHADER_PROGRAM_DEFAULTS = Object.freeze({
  TEXTURE_UNIT_INDEX: 0,
  MATRIX_TRANSPOSE: false
});
var SHADER_PROGRAM_LIMITS = Object.freeze({
  ATTRIBUTE_LOCATION_NOT_FOUND: -1,
  MIN_TEXTURE_UNIT_INDEX: 0
});

// core/exception-messages/texture2d.js
var TEXTURE2D_EXCEPTION_MESSAGES = Object.freeze({
  EXPECTS_WEBGL2_CONTEXT: "`Texture2D` expects `WebGL2RenderingContext`.",
  EXPECTS_OPTIONS_OBJECT: "`Texture2D` expects options as an object.",
  EXPECTS_FLIPY_BOOLEAN: "`Texture2D` expects `options.flipY` as boolean.",
  FAILED_CREATE_TEXTURE: "Failed to create `WebGLTexture`.",
  EXPECTS_WRAP_S_ENUM: "`Texture2D` expects `options.wrapS` as the valid WebGL wrap mode.",
  EXPECTS_WRAP_T_ENUM: "`Texture2D` expects `options.wrapT` as the valid WebGL wrap mode.",
  EXPECTS_MIN_FILTER_ENUM: "`Texture2D` expects `options.minFilter` as the valid WebGL min filter.",
  EXPECTS_MAG_FILTER_ENUM: "`Texture2D` expects `options.magFilter` as the valid WebGL mag filter.",
  EXPECTS_MIPMAP_POLICY: "`Texture2D` expects `options.mipmapPolicy` as the valid mipmap policy.",
  MIPMAP_POLICY_CONFLICT: "`Texture2D` cannot use the mipmap min filter, when mipmap policy is NONE.",
  MIPMAP_AUTO_POT_REQUIRED_FOR_MIPMAP_FILTER: "`Texture2D` cannot apply a mipmap min filter with the auto policy for a `non power-of-two` texture. Use `MIPMAP_POLICY_ALWAYS` or the non-mipmap min filter.",
  EXPECTS_SAMPLER_OPTIONS_OBJECT: "`Texture2D.setSamplerParams` expects options as an object.",
  EXPECTS_TEXTURE_UNIT_INDEX: "`Texture2D.bind` expects `textureUnitIndex` as a non-negative integer.",
  EXPECTS_URL_STRING: "`Texture2D.loadFromUrl` expects url as a non-empty string.",
  INSTANCE_DISPOSED: "`Texture2D` instance is disposed.",
  EXPECTS_LOAD_OPTIONS_OBJECT: "`Texture2D.loadFromUrl` expects options as an object.",
  EXPECTS_CROSS_ORIGIN: "`Texture2D.loadFromUrl` expects `options.crossOrigin` as `anonymous`, `use-credentials` or null.",
  FAILED_READ_MAX_TEXTURE_UNITS: "Failed to read WebGL `MAX_COMBINED_TEXTURE_IMAGE_UNITS`.",
  TEXTURE_UNIT_INDEX_OUT_OF_RANGE: (maximumIndex) => `\`Texture2D.bind\` texture unit index is out of range. Max allowed index is ${maximumIndex}.`,
  FAILED_LOAD_IMAGE: (url) => `Failed to load the texture image: ${url}`
});

// core/texture/texture2d.js
var Texture2D = class _Texture2D {
  /**
   * WebGL2 rendering context, used to: create, upload and dispose the underlying WebGL texture.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Shared lifecycle state of the underlying WebGL rendering context.
   *
   * @type {WebGLContextState}
   * @private
   */
  #state;
  /**
   * Context generation that owns the last successfully initialized handle.
   *
   * @type {object}
   * @private
   */
  #generation;
  /**
   * Underlying WebGL texture handle.
   *
   * @type {WebGLTexture | null}
   * @private
   */
  #texture;
  /**
   * When true, uploaded images are flipped vertically during upload. Applied via 'UNPACK_FLIP_Y_WEBGL'.
   *
   * @type {boolean}
   * @private
   */
  #flipY;
  /**
   * Current wrap mode for S-coordinate.
   *
   * @type {number}
   * @private
   */
  #wrapS;
  /**
   * Current wrap mode for T-coordinate.
   *
   * @type {number}
   * @private
   */
  #wrapT;
  /**
   * Current minification filter.
   *
   * @type {number}
   * @private
   */
  #minFilter;
  /**
   * Current magnification filter.
   *
   * @type {number}
   * @private
   */
  #magFilter;
  /**
   * Current mipmap generation policy.
   *
   * @type {number}
   * @private
   */
  #mipmapPolicy;
  /**
   * Indicates whether the min filter was explicitly set by the user.
   *
   * @type {boolean}
   * @private
   */
  #hasExplicitMinFilter = false;
  /**
   * Current texture width in pixels. Initialized to placeholder size and updated after a successful upload.
   *
   * @type {number}
   * @private
   */
  #width = TEXTURE2D_PLACEHOLDER.WIDTH;
  /**
   * Current texture height in pixels. Initialized to placeholder size and updated after a successful upload.
   *
   * @type {number}
   * @private
   */
  #height = TEXTURE2D_PLACEHOLDER.HEIGHT;
  /**
   * Last successfully uploaded image, retained even if its object URL is revoked.
   *
   * @type {HTMLImageElement | null}
   * @private
   */
  #image = null;
  /**
   * Indicates whether this texture instance has been disposed. Disposed textures must not be bound or updated.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context, used to create and manage the GPU resources.
   * @param {Texture2DOptions} [options]          - Optional texture creation options.
   * @throws {TypeError}                            When provided arguments do not match expected types or supported enums.
   */
  constructor(webglContext, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_WEBGL2_CONTEXT);
    }
    _Texture2D.#assertOptionsObject(options, TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_OPTIONS_OBJECT);
    this.#webglContext = webglContext;
    this.#initializeOptions(options);
    this.#state = WebGLContextState.forContext(webglContext);
    this.#ensureTexture();
  }
  /**
   * Returns the current handle, rebuilding it after context restoration.
   *
   * @returns {WebGLTexture}
   */
  get texture() {
    this.#assertNotDisposed();
    this.#ensureTexture();
    return this.#texture;
  }
  /**
   * Returns the width of the uploaded image (or the placeholder width until loaded).
   *
   * @returns {number}
   */
  get width() {
    this.#assertNotDisposed();
    return this.#width;
  }
  /**
   * Returns the height of the uploaded image (or placeholder height until loaded).
   *
   * @returns {number}
   */
  get height() {
    this.#assertNotDisposed();
    return this.#height;
  }
  /**
   * Returns false during context loss or while using the placeholder.
   * After restoration the first readiness check uploads the retained image.
   *
   * @throws {Error} If rebuilding the texture fails.
   *
   * @returns {boolean}
   */
  get isLoaded() {
    this.#assertNotDisposed();
    if (!this.#image || !this.#state.generation) {
      return false;
    }
    this.#ensureTexture();
    return true;
  }
  /**
   * Indicates whether this instance has been disposed.
   *
   * @returns {boolean}
   */
  get isDisposed() {
    return this.#isDisposed;
  }
  /**
   * Binds this texture to a texture unit.
   *
   * @param {number} textureUnitIndex - Index of the texture unit.
   */
  bind(textureUnitIndex) {
    this.#assertNotDisposed();
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < TEXTURE2D_LIMITS.MIN_TEXTURE_UNIT_INDEX) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_TEXTURE_UNIT_INDEX);
    }
    this.#state.requireGeneration();
    const webglContext = this.#webglContext;
    const maxUnits = webglContext.getParameter(webglContext.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    if (!Number.isInteger(maxUnits) || maxUnits <= TEXTURE2D_LIMITS.MIN_TEXTURE_UNIT_INDEX) {
      throw new Error(TEXTURE2D_EXCEPTION_MESSAGES.FAILED_READ_MAX_TEXTURE_UNITS);
    }
    if (textureUnitIndex >= maxUnits) {
      throw new RangeError(TEXTURE2D_EXCEPTION_MESSAGES.TEXTURE_UNIT_INDEX_OUT_OF_RANGE(maxUnits - MATH_COMMON_VALUES.UNIT));
    }
    this.#ensureTexture();
    webglContext.activeTexture(webglContext.TEXTURE0 + textureUnitIndex);
    webglContext.bindTexture(webglContext.TEXTURE_2D, this.#texture);
  }
  /**
   * Updates sampler parameters for this texture.
   *
   * @param {Texture2DOptions} [options] - Sampler options to update.
   * @throws {TypeError}                   When provided arguments do not match expected types or supported enums.
   */
  setSamplerParams(options = {}) {
    this.#assertNotDisposed();
    _Texture2D.#assertOptionsObject(options, TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_SAMPLER_OPTIONS_OBJECT);
    const hasMipmapPolicy = Object.prototype.hasOwnProperty.call(options, "mipmapPolicy");
    const mipmapPolicy = hasMipmapPolicy ? options.mipmapPolicy : this.#mipmapPolicy;
    const sampler = this.#resolveSamplerParams(options, mipmapPolicy);
    this.#assertSamplerParams(sampler);
    this.#ensureTexture();
    const previousSampler = this.#resolveSamplerParams({}, this.#mipmapPolicy);
    this.#bindTexture();
    try {
      this.#assignSamplerParams(sampler);
      if (this.#image) {
        this.#updateMipmaps(this.#shouldGenerateMipmaps(this.#width, this.#height));
      }
      this.#applySamplerParams();
      this.#assertGeneration(this.#generation);
    } catch (error) {
      this.#assignSamplerParams(previousSampler);
      throw error;
    } finally {
      this.#unbindTexture();
    }
  }
  /**
   * Loads an image from the given URL and uploads it into this WebGL texture.
   *
   * A context loss interrupts the request. Retry after restoration.
   *
   * @param {string} url                     - Image URL (relative or absolute).
   * @param {Texture2DLoadOptions} [options] - Optional load options.
   * @returns {Promise<void>}                - Promise, that resolves after successful GPU upload, or rejects on 'load/decode/upload' error.
   * @throws {TypeError}                       When arguments are invalid.
   */
  async loadFromUrl(url, options = {}) {
    this.#assertNotDisposed();
    if (typeof url !== ECMASCRIPT_TYPEOF_RESULTS.STRING || url.length < TEXTURE2D_LIMITS.MIN_URL_LENGTH) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_URL_STRING);
    }
    _Texture2D.#assertOptionsObject(options, TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_LOAD_OPTIONS_OBJECT);
    const crossOrigin = _Texture2D.#resolveCrossOrigin(options);
    const generation = this.#state.requireGeneration();
    const image = await this.#loadImage(url, crossOrigin);
    this.#assertNotDisposed();
    this.#assertGeneration(generation);
    this.#ensureTexture();
    this.#uploadImage(image, this.#texture);
    this.#assertGeneration(generation);
    this.#image = image;
    this.#width = image.width;
    this.#height = image.height;
  }
  /**
   * Releases the WebGL texture.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    if (this.#generation === this.#state.generation) {
      this.#webglContext.deleteTexture(this.#texture);
    }
    this.#image = null;
    this.#texture = null;
    this.#isDisposed = true;
  }
  /**
   * Checks the options container before reading individual properties.
   *
   * @param {Object} options - Options to validate.
   * @param {string} message - Error message for the calling method.
   * @private
   */
  static #assertOptionsObject(options, message) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(message);
    }
  }
  /**
   * Resolves creation defaults before allocating the WebGL texture.
   *
   * @param {Texture2DOptions} options - Texture creation options.
   * @private
   */
  #initializeOptions(options) {
    const {
      flipY = TEXTURE2D_DEFAULTS.FLIP_Y,
      mipmapPolicy = TEXTURE2D_DEFAULTS.MIPMAP_POLICY
    } = options;
    if (typeof flipY !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_FLIPY_BOOLEAN);
    }
    if (!this.#isValidMipmapPolicy(mipmapPolicy)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_MIPMAP_POLICY);
    }
    this.#flipY = flipY;
    this.#wrapS = this.#webglContext.REPEAT;
    this.#wrapT = this.#webglContext.REPEAT;
    this.#minFilter = this.#webglContext.LINEAR;
    this.#magFilter = this.#webglContext.LINEAR;
    const sampler = this.#resolveSamplerParams(options, mipmapPolicy);
    this.#assertSamplerParams(sampler);
    this.#assignSamplerParams(sampler);
  }
  /**
   * Combines explicitly supplied sampler values with the current settings.
   * Inherited sampler properties are ignored.
   * Setting 'minFilter' to 'null' restores automatic filter selection.
   *
   * @param {Texture2DOptions} options - Sampler overrides.
   * @param {number} mipmapPolicy      - Resolved mipmap policy.
   * @returns {Texture2DSamplerParams} - Sampler values and the explicit min filter flag.
   * @private
   */
  #resolveSamplerParams(options, mipmapPolicy) {
    const hasWrapS = Object.prototype.hasOwnProperty.call(options, "wrapS");
    const hasWrapT = Object.prototype.hasOwnProperty.call(options, "wrapT");
    const hasMagFilter = Object.prototype.hasOwnProperty.call(options, "magFilter");
    const minFilter = this.#resolveMinFilter(options);
    return {
      wrapS: hasWrapS ? options.wrapS : this.#wrapS,
      wrapT: hasWrapT ? options.wrapT : this.#wrapT,
      minFilter: minFilter.value,
      magFilter: hasMagFilter ? options.magFilter : this.#magFilter,
      mipmapPolicy,
      hasExplicitMinFilter: minFilter.isExplicit
    };
  }
  /**
   * Distinguishes an omitted min filter, an explicit override and a null reset.
   *
   * @param {Texture2DOptions} options               - Sampler overrides.
   * @returns {{value: number, isExplicit: boolean}} - Min filter value and its explicit override flag.
   * @private
   */
  #resolveMinFilter(options) {
    if (!Object.prototype.hasOwnProperty.call(options, "minFilter")) {
      return { value: this.#minFilter, isExplicit: this.#hasExplicitMinFilter };
    }
    if (options.minFilter === null) {
      return { value: this.#webglContext.LINEAR, isExplicit: false };
    }
    return { value: options.minFilter, isExplicit: true };
  }
  /**
   * Validates all resolved sampler values before changing the current settings.
   *
   * @param {Texture2DSamplerParams} sampler - Resolved sampler values.
   * @private
   */
  #assertSamplerParams(sampler) {
    if (!this.#isValidWrapMode(sampler.wrapS)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_WRAP_S_ENUM);
    }
    if (!this.#isValidWrapMode(sampler.wrapT)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_WRAP_T_ENUM);
    }
    if (!this.#isValidMinFilter(sampler.minFilter)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_MIN_FILTER_ENUM);
    }
    if (!this.#isValidMagFilter(sampler.magFilter)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_MAG_FILTER_ENUM);
    }
    if (!this.#isValidMipmapPolicy(sampler.mipmapPolicy)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_MIPMAP_POLICY);
    }
    if (sampler.mipmapPolicy === TEXTURE2D_MIPMAP_POLICIES.NONE && sampler.hasExplicitMinFilter && this.#isMipmapMinFilter(sampler.minFilter)) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.MIPMAP_POLICY_CONFLICT);
    }
  }
  /**
   * Stores validated sampler settings together.
   *
   * @param {Texture2DSamplerParams} sampler - Validated sampler values.
   * @private
   */
  #assignSamplerParams(sampler) {
    this.#wrapS = sampler.wrapS;
    this.#wrapT = sampler.wrapT;
    this.#minFilter = sampler.minFilter;
    this.#magFilter = sampler.magFilter;
    this.#mipmapPolicy = sampler.mipmapPolicy;
    this.#hasExplicitMinFilter = sampler.hasExplicitMinFilter;
  }
  /**
   * Rejects stale work even if a loss and restoration both occurred during the request.
   *
   * @param {object} generation - Generation in which the operation started.
   * @private
   */
  #assertGeneration(generation) {
    if (generation !== this.#state.generation) {
      throw new WebGLContextLostError();
    }
  }
  /**
   * Rebuilds the image or placeholder once per generation without disturbing another sampler.
   * A failed attempt leaves the retained image available for a later retry.
   *
   * @private
   */
  #ensureTexture() {
    const generation = this.#state.requireGeneration();
    if (this.#generation === generation) {
      return;
    }
    const context = this.#webglContext;
    const previous = this.#generation ? context.getParameter(context.TEXTURE_BINDING_2D) : null;
    const texture = context.createTexture();
    if (!texture) {
      this.#assertGeneration(generation);
      throw new Error(TEXTURE2D_EXCEPTION_MESSAGES.FAILED_CREATE_TEXTURE);
    }
    try {
      if (this.#image) {
        this.#uploadImage(this.#image, texture);
      } else {
        context.bindTexture(context.TEXTURE_2D, texture);
        this.#uploadPlaceholder();
        this.#applySamplerParams();
      }
      this.#assertGeneration(generation);
    } catch (error) {
      context.deleteTexture(texture);
      throw error;
    } finally {
      context.bindTexture(context.TEXTURE_2D, previous);
    }
    this.#generation = generation;
    this.#texture = texture;
  }
  /**
   * Uploads the placeholder pixel before a URL image is available.
   *
   * @private
   */
  #uploadPlaceholder() {
    const context = this.#webglContext;
    const upload = TEXTURE2D_UPLOAD;
    const placeholder = TEXTURE2D_PLACEHOLDER;
    context.texImage2D(
      context.TEXTURE_2D,
      upload.BASE_MIPMAP_LEVEL,
      context.RGBA,
      placeholder.WIDTH,
      placeholder.HEIGHT,
      upload.BORDER,
      context.RGBA,
      context.UNSIGNED_BYTE,
      TEXTURE2D_PLACEHOLDER_PIXEL
    );
  }
  /**
   * Resolves and validates the optional cross-origin mode.
   *
   * @param {Texture2DLoadOptions} options - Image request options.
   * @returns {string | null}              - Cross-origin mode for the image request.
   * @private
   */
  static #resolveCrossOrigin(options) {
    const hasCrossOrigin = Object.prototype.hasOwnProperty.call(options, "crossOrigin");
    const crossOrigin = hasCrossOrigin ? options.crossOrigin : null;
    if (crossOrigin !== null && crossOrigin !== TEXTURE2D_CROSS_ORIGIN.ANONYMOUS && crossOrigin !== TEXTURE2D_CROSS_ORIGIN.USE_CREDENTIALS) {
      throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.EXPECTS_CROSS_ORIGIN);
    }
    return crossOrigin;
  }
  /**
   * Loads an 'HTMLImageElement' from a URL.
   *
   * @param {string} url                  - Image URL.
   * @param {(string|null)} crossOrigin   - Optional CORS mode: 'anonymous/use-credentials'.
   * @returns {Promise<HTMLImageElement>} - Promise, that resolves with a decoded image on 'load', or rejects on 'error'.
   * @private
   */
  async #loadImage(url, crossOrigin) {
    const image = new Image();
    const canvas = this.#webglContext.canvas;
    let onContextLost = null;
    if (typeof crossOrigin === ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      image.crossOrigin = crossOrigin;
    }
    try {
      return await new Promise((resolve, reject) => {
        onContextLost = () => reject(new WebGLContextLostError());
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(TEXTURE2D_EXCEPTION_MESSAGES.FAILED_LOAD_IMAGE(url)));
        canvas.addEventListener(WEBGL_CONTEXT_EVENTS.LOST, onContextLost);
        image.src = url;
      });
    } finally {
      canvas.removeEventListener(WEBGL_CONTEXT_EVENTS.LOST, onContextLost);
      image.onload = null;
      image.onerror = null;
    }
  }
  /**
   * Uploads the given image into the GPU texture.
   *
   * @param {HTMLImageElement} image - Loaded image element.
   * @param {WebGLTexture} texture   - Destination handle for the upload.
   * @private
   */
  #uploadImage(image, texture) {
    const webglContext = this.#webglContext;
    const previousFlipY = webglContext.getParameter(webglContext.UNPACK_FLIP_Y_WEBGL);
    webglContext.bindTexture(webglContext.TEXTURE_2D, texture);
    try {
      this.#setFlipY(this.#flipY);
      const generateMipmaps = this.#shouldGenerateMipmaps(image.width, image.height);
      webglContext.texImage2D(
        webglContext.TEXTURE_2D,
        TEXTURE2D_UPLOAD.BASE_MIPMAP_LEVEL,
        webglContext.RGBA,
        webglContext.RGBA,
        webglContext.UNSIGNED_BYTE,
        image
      );
      this.#updateMipmaps(generateMipmaps);
      this.#applySamplerParams();
    } finally {
      this.#setFlipY(previousFlipY);
      if (texture === this.#texture) {
        this.#unbindTexture();
      }
    }
  }
  /**
   * Applies the upload orientation using the integer values expected by WebGL.
   *
   * @param {boolean} flipY - Vertical image orientation.
   * @private
   */
  #setFlipY(flipY) {
    const webglContext = this.#webglContext;
    const upload = TEXTURE2D_UPLOAD;
    const value = flipY ? upload.TRUE_AS_INTEGER : upload.FALSE_AS_INTEGER;
    webglContext.pixelStorei(webglContext.UNPACK_FLIP_Y_WEBGL, value);
  }
  /**
   * Applies current sampler parameters to the bound texture.
   *
   * @private
   */
  #applySamplerParams() {
    const webglContext = this.#webglContext;
    webglContext.texParameteri(webglContext.TEXTURE_2D, webglContext.TEXTURE_WRAP_S, this.#wrapS);
    webglContext.texParameteri(webglContext.TEXTURE_2D, webglContext.TEXTURE_WRAP_T, this.#wrapT);
    webglContext.texParameteri(webglContext.TEXTURE_2D, webglContext.TEXTURE_MIN_FILTER, this.#minFilter);
    webglContext.texParameteri(webglContext.TEXTURE_2D, webglContext.TEXTURE_MAG_FILTER, this.#magFilter);
  }
  /**
   * Validates the filter against the incoming dimensions before upload.
   *
   * @param {number} width  - Image width.
   * @param {number} height - Image height.
   * @returns {boolean}     - Whether the current policy requires mipmaps.
   * @private
   */
  #shouldGenerateMipmaps(width, height) {
    if (this.#mipmapPolicy === TEXTURE2D_MIPMAP_POLICIES.NONE) {
      return false;
    }
    if (this.#mipmapPolicy === TEXTURE2D_MIPMAP_POLICIES.AUTO && !(this.#isPowerOfTwo(width) && this.#isPowerOfTwo(height))) {
      if (this.#hasExplicitMinFilter && this.#isMipmapMinFilter(this.#minFilter)) {
        throw new TypeError(TEXTURE2D_EXCEPTION_MESSAGES.MIPMAP_AUTO_POT_REQUIRED_FOR_MIPMAP_FILTER);
      }
      return false;
    }
    return true;
  }
  /**
   * Generates the requested levels and synchronizes automatic minification filtering.
   *
   * @param {boolean} generateMipmaps - Whether to generate mipmaps for the bound texture.
   * @private
   */
  #updateMipmaps(generateMipmaps) {
    if (generateMipmaps) {
      this.#webglContext.generateMipmap(this.#webglContext.TEXTURE_2D);
    }
    if (this.#hasExplicitMinFilter) {
      return;
    }
    this.#minFilter = generateMipmaps ? this.#webglContext.LINEAR_MIPMAP_LINEAR : this.#webglContext.LINEAR;
  }
  /**
   * Checks whether a value is a valid wrap mode.
   *
   * @param {number} value - Wrap mode value to validate.
   * @returns {boolean}      True, when value is a supported wrap mode.
   * @private
   */
  #isValidWrapMode(value) {
    const webglContext = this.#webglContext;
    return value === webglContext.REPEAT || value === webglContext.CLAMP_TO_EDGE || value === webglContext.MIRRORED_REPEAT;
  }
  /**
   * Checks whether a value is a valid minification filter.
   *
   * @param {number} value - Filter value to validate.
   * @returns {boolean}      True, when value is a supported min filter.
   * @private
   */
  #isValidMinFilter(value) {
    const webglContext = this.#webglContext;
    return value === webglContext.NEAREST || value === webglContext.LINEAR || value === webglContext.NEAREST_MIPMAP_NEAREST || value === webglContext.LINEAR_MIPMAP_NEAREST || value === webglContext.NEAREST_MIPMAP_LINEAR || value === webglContext.LINEAR_MIPMAP_LINEAR;
  }
  /**
   * Checks whether a value is a valid magnification filter.
   *
   * @param {number} value - Filter value to validate.
   * @returns {boolean}      True, when value is a supported mag filter.
   * @private
   */
  #isValidMagFilter(value) {
    const webglContext = this.#webglContext;
    return value === webglContext.NEAREST || value === webglContext.LINEAR;
  }
  /**
   * Checks whether a value is a valid mipmap policy.
   *
   * @param {number} value - Policy value to validate.
   * @returns {boolean}      True, when value is a supported policy.
   * @private
   */
  #isValidMipmapPolicy(value) {
    return value === TEXTURE2D_MIPMAP_POLICIES.NONE || value === TEXTURE2D_MIPMAP_POLICIES.ALWAYS || value === TEXTURE2D_MIPMAP_POLICIES.AUTO;
  }
  /**
   * Checks whether a min filter value uses mipmaps.
   *
   * @param {number} value - Filter value to validate.
   * @returns {boolean}      True, when the filter expects mipmaps.
   * @private
   */
  #isMipmapMinFilter(value) {
    const webglContext = this.#webglContext;
    return value === webglContext.NEAREST_MIPMAP_NEAREST || value === webglContext.LINEAR_MIPMAP_NEAREST || value === webglContext.NEAREST_MIPMAP_LINEAR || value === webglContext.LINEAR_MIPMAP_LINEAR;
  }
  /**
   * Checks whether an integer value is a 'power-of-two'.
   *
   * @param {number} value - Value to check.
   * @returns {boolean}    - True, if value is a 'power-of-two' (e.g.: 2, 4, 8, ...), otherwise false.
   * @private
   */
  #isPowerOfTwo(value) {
    return Number.isInteger(value) && value >= MATH_COMMON_VALUES.UNIT && (value & value - MATH_COMMON_VALUES.UNIT) === MATH_COMMON_VALUES.ZERO;
  }
  /**
   * @private
   */
  #bindTexture() {
    this.#webglContext.bindTexture(this.#webglContext.TEXTURE_2D, this.#texture);
  }
  /**
   * @private
   */
  #unbindTexture() {
    this.#webglContext.bindTexture(this.#webglContext.TEXTURE_2D, null);
  }
  /**
   * @private
   */
  #assertNotDisposed() {
    if (this.#isDisposed) {
      throw new Error(TEXTURE2D_EXCEPTION_MESSAGES.INSTANCE_DISPOSED);
    }
  }
};

// core/shader/shader-program.js
var ShaderProgram = class _ShaderProgram {
  /**
   * Raw WebGL2 rendering context.
   * Used for all shader program operations (e.g.: compile/link/use, uniforms, attributes).
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglRenderingContext;
  /**
   * Shared lifecycle state of the underlying WebGL rendering context.
   *
   * @type {WebGLContextState}
   * @private
   */
  #state;
  /**
   * Context generation associated with the currently linked shader program.
   *
   * @type {object}
   * @private
   */
  #generation;
  /**
   * Original vertex shader source code retained for program restoration.
   *
   * @type {string | null}
   * @private
   */
  #vertexSource;
  /**
   * Original fragment shader source code retained for program restoration.
   *
   * @type {string | null}
   * @private
   */
  #fragmentSource;
  /**
   * Linked WebGL program instance.
   *
   * @type {WebGLProgram | null}
   * @private
   */
  #program;
  /**
   * Cache of uniform locations by uniform name.
   * Avoids repeated calls to getUniformLocation for the same program.
   *
   * @type {Map<string, WebGLUniformLocation>}
   * @private
   */
  #uniformLocations;
  /**
   * Indicates whether this shader program has been disposed.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * @param {WebGL2RenderingContext} webglRenderingContext - WebGL2 rendering context used to create shaders and the program.
   * @param {string} vertexSource                          - GLSL source code of the vertex shader.
   * @param {string} fragmentSource                        - GLSL source code of the fragment shader.
   */
  constructor(webglRenderingContext, vertexSource, fragmentSource) {
    _ShaderProgram.#assertConstructorArguments(webglRenderingContext, vertexSource, fragmentSource);
    this.#webglRenderingContext = webglRenderingContext;
    this.#uniformLocations = /* @__PURE__ */ new Map();
    this.#state = WebGLContextState.forContext(webglRenderingContext);
    this.#vertexSource = vertexSource;
    this.#fragmentSource = fragmentSource;
    this.#ensureProgram();
  }
  /**
   * Returns the current program. Reacquire raw handles and locations after context restoration.
   *
   * @returns {WebGLProgram}
   */
  get program() {
    this.#assertNotDisposed();
    this.#ensureProgram();
    return this.#program;
  }
  /**
   * Makes this program active for subsequent draw calls.
   */
  use() {
    this.#webglRenderingContext.useProgram(this.program);
  }
  /**
   * Returns the attribute location for the given attribute name.
   * This is useful for manual `vertexAttribPointer` setups.
   *
   * @param {string} name - Attribute name in the linked shader program.
   * @returns {number}    - Attribute location (0+).
   */
  getAttribLocation(name) {
    this.#assertNotDisposed();
    if (typeof name !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.ATTRIBUTE_NAME_TYPE);
    }
    const location = this.#webglRenderingContext.getAttribLocation(this.program, name);
    if (location === SHADER_PROGRAM_LIMITS.ATTRIBUTE_LOCATION_NOT_FOUND) {
      throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.ATTRIBUTE_NOT_FOUND(name));
    }
    return location;
  }
  /**
   * Returns a cached uniform location.
   * This can be used for manual `gl.uniform*` calls.
   *
   * @param {string} name - Uniform name in the linked shader program.
   * @returns {WebGLUniformLocation}
   */
  getUniformLocation(name) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.UNIFORM_NAME_TYPE);
    return this.#getUniformLocation(name);
  }
  /**
   * Sets a float uniform.
   *
   * @param {string} name  - Name of the uniform variable.
   * @param {number} value - Float value to upload.
   */
  setFloat(name, value) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.FLOAT_NAME_TYPE);
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.FLOAT_VALUE_TYPE);
    }
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform1f(location, value);
  }
  /**
   * Sets an integer uniform.
   *
   * @param {string} name  - Name of the uniform variable.
   * @param {number} value - Integer value to upload.
   */
  setInt(name, value) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.INT_NAME_TYPE);
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isInteger(value)) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.INT_VALUE_TYPE);
    }
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform1i(location, value);
  }
  /**
   * Sets a `sampler2D` uniform and binds a `Texture2D` to the specified texture unit.
   *
   * @param {string} name                   - Name of the uniform variable.
   * @param {Texture2D} texture             - `Texture2D` instance to bind.
   * @param {number} [textureUnitIndex = 0] - Texture unit index (0 => N).
   */
  setTexture2D(name, texture, textureUnitIndex = SHADER_PROGRAM_DEFAULTS.TEXTURE_UNIT_INDEX) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.TEXTURE_NAME_TYPE);
    if (!(texture instanceof Texture2D)) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.TEXTURE_TYPE);
    }
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < SHADER_PROGRAM_LIMITS.MIN_TEXTURE_UNIT_INDEX) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.TEXTURE_UNIT_INDEX);
    }
    this.#state.requireGeneration();
    texture.bind(textureUnitIndex);
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform1i(location, textureUnitIndex);
  }
  /**
   * Sets a vec2 uniform.
   *
   * @param {string} name                   - Name of the uniform variable.
   * @param {Float32Array | number[]} value - Two numeric components.
   */
  setVector2(name, value) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR2_NAME_TYPE);
    _ShaderProgram.#assertVector(
      value,
      SHADER_PROGRAM_LAYOUT.VECTOR2_ELEMENT_COUNT,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR2_TYPE,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR2_LENGTH
    );
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform2fv(location, value);
  }
  /**
   * Sets a vec3 uniform.
   *
   * @param {string} name                   - Name of the uniform variable.
   * @param {Float32Array | number[]} value - Three numeric components.
   */
  setVector3(name, value) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR3_NAME_TYPE);
    _ShaderProgram.#assertVector(
      value,
      MATH_LAYOUT.VECTOR3_ELEMENT_COUNT,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR3_TYPE,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR3_LENGTH
    );
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform3fv(location, value);
  }
  /**
   * Sets a `vec4` uniform.
   *
   * @param {string} name                   - Name of the uniform variable.
   * @param {Float32Array | number[]} value - Four numeric components.
   */
  setVector4(name, value) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR4_NAME_TYPE);
    _ShaderProgram.#assertVector(
      value,
      SHADER_PROGRAM_LAYOUT.VECTOR4_ELEMENT_COUNT,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR4_TYPE,
      SHADER_PROGRAM_EXCEPTION_MESSAGES.VECTOR4_LENGTH
    );
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniform4fv(location, value);
  }
  /**
   * Sets a 4x4 matrix uniform.
   *
   * @param {string} name         - Name of the uniform variable in the GLSL program.
   * @param {Float32Array} matrix - 4x4 matrix in column-major order to upload to the uniform.
   */
  setMatrix4(name, matrix) {
    this.#assertUniformName(name, SHADER_PROGRAM_EXCEPTION_MESSAGES.MATRIX4_NAME_TYPE);
    if (!(matrix instanceof Float32Array) || matrix.length !== MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.MATRIX4_TYPE);
    }
    const location = this.#getUniformLocation(name);
    this.#webglRenderingContext.uniformMatrix4fv(
      location,
      SHADER_PROGRAM_DEFAULTS.MATRIX_TRANSPOSE,
      matrix
    );
  }
  /**
   * Releases the underlying WebGL program. After calling dispose, this instance must not be used.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    if (this.#generation === this.#state.generation) {
      this.#webglRenderingContext.deleteProgram(this.#program);
    }
    this.#uniformLocations.clear();
    this.#vertexSource = null;
    this.#fragmentSource = null;
    this.#program = null;
    this.#isDisposed = true;
  }
  /**
   * Validates constructor arguments before allocating WebGL resources.
   *
   * @param {WebGL2RenderingContext} webglRenderingContext - Rendering context to validate.
   * @param {string} vertexSource                          - Vertex shader source.
   * @param {string} fragmentSource                        - Fragment shader source.
   * @private
   */
  static #assertConstructorArguments(webglRenderingContext, vertexSource, fragmentSource) {
    if (!(webglRenderingContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.CONTEXT_TYPE);
    }
    if (typeof vertexSource !== ECMASCRIPT_TYPEOF_RESULTS.STRING || typeof fragmentSource !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(SHADER_PROGRAM_EXCEPTION_MESSAGES.SOURCE_TYPE);
    }
  }
  /**
   * Rejects operations after the program has been released.
   *
   * @private
   */
  #assertNotDisposed() {
    if (this.#isDisposed) {
      throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.DISPOSED);
    }
  }
  /**
   * Validates a uniform name while preserving each public method's error message.
   *
   * @param {string} name    - Uniform name to validate.
   * @param {string} message - Error message for the calling method.
   * @private
   */
  #assertUniformName(name, message) {
    this.#assertNotDisposed();
    if (typeof name !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(message);
    }
  }
  /**
   * Checks vector storage and length without copying its components.
   *
   * @param {Float32Array | number[]} value - Vector to validate.
   * @param {number} elementCount           - Required component count.
   * @param {string} typeMessage            - Error message for unsupported storage.
   * @param {string} lengthMessage          - Error message for an incorrect length.
   * @private
   */
  static #assertVector(value, elementCount, typeMessage, lengthMessage) {
    if (!Array.isArray(value) && !(value instanceof Float32Array)) {
      throw new TypeError(typeMessage);
    }
    if (value.length !== elementCount) {
      throw new TypeError(lengthMessage);
    }
  }
  /**
   * Looks up a validated uniform name and caches successful results.
   *
   * @param {string} name - Name of the uniform variable in the linked shader program.
   * @returns {WebGLUniformLocation}
   * @private
   */
  #getUniformLocation(name) {
    this.#assertNotDisposed();
    this.#ensureProgram();
    if (this.#uniformLocations.has(name)) {
      return this.#uniformLocations.get(name);
    }
    const location = this.#webglRenderingContext.getUniformLocation(this.#program, name);
    if (location === null) {
      throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.UNIFORM_NOT_FOUND(name));
    }
    this.#uniformLocations.set(name, location);
    return location;
  }
  /**
   * Publish a linked program and discard cached locations only after a successful rebuild.
   *
   * @private
   */
  #ensureProgram() {
    const generation = this.#state.requireGeneration();
    if (this.#generation === generation) {
      return;
    }
    const program = this.#createProgram(this.#vertexSource, this.#fragmentSource);
    this.#uniformLocations.clear();
    this.#program = program;
    this.#generation = generation;
  }
  /**
   * Compiles both shaders and releases them after linking or a failure.
   *
   * @param {string} vertexSource   - Vertex shader source.
   * @param {string} fragmentSource - Fragment shader source.
   * @returns {WebGLProgram}
   * @private
   */
  #createProgram(vertexSource, fragmentSource) {
    const vertexShader = this.#compileShader(this.#webglRenderingContext.VERTEX_SHADER, vertexSource);
    let fragmentShader = null;
    try {
      fragmentShader = this.#compileShader(this.#webglRenderingContext.FRAGMENT_SHADER, fragmentSource);
      return this.#linkProgram(vertexShader, fragmentShader);
    } finally {
      this.#webglRenderingContext.deleteShader(vertexShader);
      if (fragmentShader !== null) {
        this.#webglRenderingContext.deleteShader(fragmentShader);
      }
    }
  }
  /**
   * Links compiled shaders and deletes the program if linking fails.
   *
   * @param {WebGLShader} vertexShader   - Compiled vertex shader.
   * @param {WebGLShader} fragmentShader - Compiled fragment shader.
   * @returns {WebGLProgram}
   * @private
   */
  #linkProgram(vertexShader, fragmentShader) {
    const context = this.#webglRenderingContext;
    const program = context.createProgram();
    if (!program) {
      this.#state.requireGeneration();
      throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.PROGRAM_CREATION);
    }
    try {
      context.attachShader(program, vertexShader);
      context.attachShader(program, fragmentShader);
      context.linkProgram(program);
      if (!context.getProgramParameter(program, context.LINK_STATUS)) {
        this.#state.requireGeneration();
        const infoLog = context.getProgramInfoLog(program) || SHADER_PROGRAM_EXCEPTION_MESSAGES.UNKNOWN_LINK_ERROR;
        throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.PROGRAM_LINK(infoLog));
      }
      this.#state.requireGeneration();
      return program;
    } catch (error) {
      context.deleteProgram(program);
      throw error;
    }
  }
  /**
   * Compiles a shader and deletes it if compilation fails.
   *
   * @param {number} type   - WebGL shader type.
   * @param {string} source - Shader source validated by the constructor.
   * @returns {WebGLShader}
   * @private
   */
  #compileShader(type, source) {
    const context = this.#webglRenderingContext;
    const shader = context.createShader(type);
    if (!shader) {
      this.#state.requireGeneration();
      throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.SHADER_CREATION);
    }
    try {
      context.shaderSource(shader, source.trim());
      context.compileShader(shader);
      if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
        this.#state.requireGeneration();
        const infoLog = context.getShaderInfoLog(shader) || SHADER_PROGRAM_EXCEPTION_MESSAGES.UNKNOWN_COMPILE_ERROR;
        throw new Error(SHADER_PROGRAM_EXCEPTION_MESSAGES.SHADER_COMPILE(infoLog));
      }
      return shader;
    } catch (error) {
      context.deleteShader(shader);
      throw error;
    }
  }
};

// core/material/material.js
var Material = class {
  /**
   * WebGL2 rendering context used to create and manage GPU resources.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Shader program used by this material to render geometry.
   *
   * @type {ShaderProgram}
   * @private
   */
  #shaderProgram;
  /**
   * Opacity multiplier (alpha) in [0..1].
   *
   * @type {number}
   * @private
   */
  #opacity = MATERIAL_OPACITY.DEFAULT;
  /**
   * When enabled, the renderer should draw geometry using wireframe indices (lines) instead of solid triangles.
   *
   * @type {boolean}
   * @private
   */
  #wireframeEnabled = MATERIAL_DEFAULTS.WIREFRAME_ENABLED;
  /**
   * Ownership flag. When true, this material is responsible for disposing the shader program.
   *
   * @type {boolean}
   * @private
   */
  #ownsShaderProgram = MATERIAL_DEFAULTS.OWNS_SHADER_PROGRAM;
  /**
   * Indicates whether the material has been disposed and can no longer be used.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to create and manage GPU resources.
   * @param {ShaderProgram} shaderProgram         - Compiled and linked shader program used by this material for rendering.
   * @param {MaterialOptions} [options]           - Material options.
   */
  constructor(webglContext, shaderProgram, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(MATERIAL_EXCEPTION_MESSAGES.WEBGL_CONTEXT_TYPE);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const { ownsShaderProgram = MATERIAL_DEFAULTS.OWNS_SHADER_PROGRAM } = options;
    if (typeof ownsShaderProgram !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(MATERIAL_EXCEPTION_MESSAGES.OWNERSHIP_TYPE);
    }
    if (!(shaderProgram instanceof ShaderProgram)) {
      throw new TypeError(MATERIAL_EXCEPTION_MESSAGES.SHADER_PROGRAM_TYPE);
    }
    this.#webglContext = webglContext;
    this.#shaderProgram = shaderProgram;
    this.#ownsShaderProgram = ownsShaderProgram;
  }
  /**
   * @returns {WebGL2RenderingContext} - WebGL2 rendering context used by this material.
   */
  get webglContext() {
    this.#assertNotDisposed();
    return this.#webglContext;
  }
  /**
   * @returns {ShaderProgram} - Shader program used by this material for rendering.
   */
  get shaderProgram() {
    this.#assertNotDisposed();
    return this.#shaderProgram;
  }
  /**
   * Returns the current opacity multiplier.
   *
   * @returns {number}
   */
  get opacity() {
    this.#assertNotDisposed();
    return this.#opacity;
  }
  /**
   * Sets opacity multiplier (alpha).
   *
   * @param {number} value - Opacity multiplier in [0..1].
   */
  setOpacity(value) {
    this.#assertNotDisposed();
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MATERIAL_EXCEPTION_MESSAGES.OPACITY_TYPE);
    }
    if (value < MATERIAL_OPACITY.MIN || value > MATERIAL_OPACITY.MAX) {
      throw new RangeError(MATERIAL_EXCEPTION_MESSAGES.OPACITY_RANGE);
    }
    this.#opacity = value;
  }
  /**
   * @returns {boolean} True, when opacity is lower than `1.0`.
   */
  isTransparent() {
    this.#assertNotDisposed();
    return this.#opacity < MATERIAL_OPACITY.MAX;
  }
  /**
   * Indicates whether this material has been disposed.
   *
   * @returns {boolean} - True, when this material has been disposed and can no longer be used.
   */
  get isDisposed() {
    return this.#isDisposed;
  }
  /**
   * Makes this material's shader program active.
   */
  use() {
    this.#assertNotDisposed();
    this.#shaderProgram.use();
  }
  /**
   * Enables or disables wireframe rendering.
   *
   * @param {boolean} enabled - When true, switches material to wireframe mode. When false, uses solid rendering.
   */
  setWireframeEnabled(enabled) {
    this.#assertNotDisposed();
    this.#wireframeEnabled = Boolean(enabled);
  }
  /**
   * Toggles wireframe mode.
   */
  toggleWireframe() {
    this.#assertNotDisposed();
    this.#wireframeEnabled = !this.#wireframeEnabled;
  }
  /**
   * @returns {boolean} - True, when wireframe rendering is enabled and false for solid rendering.
   */
  isWireframeEnabled() {
    this.#assertNotDisposed();
    return this.#wireframeEnabled;
  }
  /**
   * Releases GPU resources owned by this material.
   * If ownsShaderProgram is true, the underlying shader program will be disposed as well.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    if (this.#ownsShaderProgram) {
      this.#shaderProgram.dispose();
    }
    this.#isDisposed = true;
  }
  /**
   * @private
   */
  #assertNotDisposed() {
    if (this.#isDisposed) {
      throw new Error(MATERIAL_EXCEPTION_MESSAGES.INSTANCE_DISPOSED);
    }
  }
};

// core/scene/mesh.js
var Mesh = class extends Object3D {
  /**
   * Geometry used by this mesh (vertex/index buffers, VAO).
   *
   * @type {Geometry}
   * @private
   */
  #geometry;
  /**
   * Material used by this mesh (shader program + render state + uniforms).
   *
   * @type {Material}
   * @private
   */
  #material;
  /**
   * When true, `Mesh.dispose()` will dispose the geometry. Use false for shared geometries.
   *
   * @type {boolean}
   * @private
   */
  #ownsGeometry;
  /**
   * When true, `Mesh.dispose()` will dispose the material.
   * Use false when material (and its textures) is shared between meshes.
   *
   * @type {boolean}
   * @private
   */
  #ownsMaterial;
  /**
   * Indicates whether this mesh has been disposed. Disposed meshes should not be rendered.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * @param {Geometry} geometry                       - Geometry, that provides vertex and index buffers for this mesh.
   * @param {Material} material                       - Material, that defines how the geometry should be shaded and rendered.
   * @param {MeshOwnershipOptions} [ownershipOptions] - Ownership flags for geometry/material.
   */
  constructor(geometry, material, ownershipOptions = {}) {
    super();
    if (!(geometry instanceof Geometry)) {
      throw new TypeError("Mesh constructor expects a Geometry instance.");
    }
    if (!(material instanceof Material)) {
      throw new TypeError("Mesh constructor expects a Material instance.");
    }
    const ownershipOptionsPrototype = ownershipOptions === null ? null : Object.getPrototypeOf(ownershipOptions);
    if (ownershipOptions === null || typeof ownershipOptions !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(ownershipOptions) || ownershipOptionsPrototype !== Object.prototype && ownershipOptionsPrototype !== null) {
      throw new TypeError("Mesh constructor expects `ownershipOptions` as a plain object.");
    }
    const {
      ownsGeometry = MESH_DEFAULTS.OWNS_GEOMETRY,
      ownsMaterial = MESH_DEFAULTS.OWNS_MATERIAL
    } = ownershipOptions;
    if (typeof ownsGeometry !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("Mesh constructor option `ownsGeometry` must be a boolean.");
    }
    if (typeof ownsMaterial !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("Mesh constructor option `ownsMaterial` must be a boolean.");
    }
    this.#geometry = geometry;
    this.#material = material;
    this.#ownsGeometry = ownsGeometry;
    this.#ownsMaterial = ownsMaterial;
  }
  /**
   * Releases GPU resources owned by this mesh (geometry and/or material).
   * After dispose, the mesh can remain as a scene object, but it should not be rendered.
   * Important ownership rule, if `ownsMaterial=false`, `Mesh.dispose()` must NOT dispose the material (and its textures).
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    if (this.#ownsGeometry) {
      this.#geometry.dispose();
    }
    if (this.#ownsMaterial) {
      this.#material.dispose();
    }
    this.#isDisposed = true;
  }
  /**
   * @returns {Geometry}
   */
  get geometry() {
    return this.#geometry;
  }
  /**
   * @returns {Material}
   */
  get material() {
    return this.#material;
  }
  /**
   * @returns {boolean}
   */
  get ownsGeometry() {
    return this.#ownsGeometry;
  }
  /**
   * @returns {boolean}
   */
  get ownsMaterial() {
    return this.#ownsMaterial;
  }
  /**
   * @returns {boolean}
   */
  get isDisposed() {
    return this.#isDisposed;
  }
};

// core/scene/scene.js
var Scene = class extends Object3D {
  constructor() {
    super();
  }
};

// core/scene/camera.js
var Camera = class extends Object3D {
  /**
   * Cached view matrix buffer. Reused between frames to avoid allocations.
   *
   * @type {Float32Array}
   * @private
   */
  #viewMatrix;
  /**
   * Cached local `position X` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedPositionX = Number.NaN;
  /**
   * Cached local `position Y` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedPositionY = Number.NaN;
  /**
   * Cached local `position Z` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedPositionZ = Number.NaN;
  /**
   * Cached local `rotation X` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedRotationX = Number.NaN;
  /**
   * Cached local `rotation Y` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedRotationY = Number.NaN;
  /**
   * Cached local `rotation Z` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedRotationZ = Number.NaN;
  /**
   * Cached scalar component, or null for Euler rotation.
   *
   * @type {number | null}
   * @private
   */
  #cachedRotationW = null;
  /**
   * Reusable destination for the active local quaternion.
   *
   * @type {Quaternion}
   * @private
   */
  #viewRotation = new Quaternion();
  /**
   * Cached local `scale X` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedScaleX = Number.NaN;
  /**
   * Cached local `scale Y` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedScaleY = Number.NaN;
  /**
   * Cached local `scale Z` component used to detect transform changes.
   *
   * @type {number}
   * @private
   */
  #cachedScaleZ = Number.NaN;
  constructor() {
    super();
    this.#viewMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
  }
  /**
   * Returns the view matrix (inverse of camera local TRS transform).
   * The returned matrix is cached and reused between calls.
   *
   * @returns {Float32Array} - Cached view matrix.
   */
  getViewMatrix() {
    this.#updateViewMatrixIfRequired();
    return this.#viewMatrix;
  }
  /**
   * Returns the projection matrix for this camera.
   * Derived camera classes must implement this method.
   *
   * @throws {Error} Always throws in the base class.
   * @returns {Float32Array} - Projection matrix.
   */
  getProjectionMatrix() {
    throw new Error("`Camera.getProjectionMatrix` must be implemented in a derived camera class.");
  }
  /**
   * Updates the camera aspect ratio (width/height).
   * Base camera class does not define, how aspect ratio affects the projection.
   *
   * @param {number} aspectRatio - New viewport aspect ratio.
   */
  setAspectRatio(aspectRatio) {
    if (typeof aspectRatio !== "number") {
      throw new TypeError("`Camera.setAspectRatio` expects `aspectRatio` as a number.");
    }
    throw new Error("`Camera.setAspectRatio` must be implemented in a derived camera class.");
  }
  /**
   * Recomputes the view matrix only, when local transform changes since the last call.
   *
   * @private
   */
  #updateViewMatrixIfRequired() {
    const position = this.position;
    const rotation = this.copyQuaternionTo(this.#viewRotation) ?? this.rotation;
    const scale = this.scale;
    const isViewDirty = this.#isTransformChanged(position, rotation, scale);
    if (isViewDirty === true) {
      this.#writeViewMatrixTo(this.#viewMatrix, position, rotation, scale);
      this.#cacheTransform(position, rotation, scale);
    }
  }
  /**
   * Writes a view matrix into an existing output matrix.
   *
   * A view matrix is the inverse of the camera transform.
   * It moves the world-space coordinates into the camera-relative view-space.
   *
   * 'Object3D' builds local transforms in this order:
   *
   * local = T * R * S, where R comes from the quaternion or Rz * Ry * Rx
   *
   * Therefore the inverse view transform is applied in reverse order:
   *
   * view = inv(S) * inv(R) * inv(T)
   *
   * The inverse of the rotation block is its transpose, because the rotation
   * matrix is orthonormal. The inverse scale is applied to the rows of that
   * transposed rotation block, forming matrix:
   *
   * A = inv(S) * R^T
   *
   * Camera translation is then inverted as '-A * position', because the world must be
   * shifted by the opposite camera position after the inverse rotation/scale basis is known.
   *
   * Scale components must be non-zero. A zero scale would have no reciprocal,
   * so the camera transform could not be inverted into a valid view matrix.
   *
   * The method writes the matrix into 'out' and returns that same 'out' buffer.
   *
   * @private
   * @param {Float32Array}         out      - Output view matrix.
   * @param {Vector3}              position - Camera position.
   * @param {Vector3 | Quaternion} rotation - Euler angles in radians or a unit quaternion.
   * @param {Vector3}              scale    - Camera scale (nonzero on all axes).
   * @returns {Float32Array}                - The output matrix.
   */
  #writeViewMatrixTo(out, position, rotation, scale) {
    if (scale.x === MATH_MATRIX_VALUES.ZERO || scale.y === MATH_MATRIX_VALUES.ZERO || scale.z === MATH_MATRIX_VALUES.ZERO) {
      throw new RangeError("Private method `Camera.#writeViewMatrixTo` cannot invert a zero scale.");
    }
    if (rotation instanceof Quaternion) {
      const { ZERO, UNIT } = MATH_MATRIX_VALUES;
      Matrix4.writeQuaternionTransformationTo(out, ZERO, ZERO, ZERO, rotation, UNIT, UNIT, UNIT);
      const [rot002, rot102, rot202, , rot012, rot112, rot212, , rot022, rot122, rot222] = out;
      return this.#writeInverseTo(
        out,
        position,
        scale,
        rot002,
        rot012,
        rot022,
        rot102,
        rot112,
        rot122,
        rot202,
        rot212,
        rot222
      );
    }
    const rotationX = rotation.x;
    const rotationY = rotation.y;
    const rotationZ = rotation.z;
    const cosX = Math.cos(rotationX);
    const sinX = Math.sin(rotationX);
    const cosY = Math.cos(rotationY);
    const sinY = Math.sin(rotationY);
    const cosZ = Math.cos(rotationZ);
    const sinZ = Math.sin(rotationZ);
    const rot00 = cosZ * cosY;
    const rot01 = cosZ * sinY * sinX - sinZ * cosX;
    const rot02 = cosZ * sinY * cosX + sinZ * sinX;
    const rot10 = sinZ * cosY;
    const rot11 = sinZ * sinY * sinX + cosZ * cosX;
    const rot12 = sinZ * sinY * cosX - cosZ * sinX;
    const rot20 = -sinY;
    const rot21 = cosY * sinX;
    const rot22 = cosY * cosX;
    return this.#writeInverseTo(
      out,
      position,
      scale,
      rot00,
      rot01,
      rot02,
      rot10,
      rot11,
      rot12,
      rot20,
      rot21,
      rot22
    );
  }
  /**
   * Writes the inverse local transform from the rows of an orthonormal rotation.
   *
   * @param {Float32Array} out      - Destination view matrix.
   * @param {Vector3}      position - Local camera position.
   * @param {Vector3}      scale    - Nonzero local scale.
   * @param {number}       rot00    - Rotation entry at row 0, column 0.
   * @param {number}       rot01    - Rotation entry at row 0, column 1.
   * @param {number}       rot02    - Rotation entry at row 0, column 2.
   * @param {number}       rot10    - Rotation entry at row 1, column 0.
   * @param {number}       rot11    - Rotation entry at row 1, column 1.
   * @param {number}       rot12    - Rotation entry at row 1, column 2.
   * @param {number}       rot20    - Rotation entry at row 2, column 0.
   * @param {number}       rot21    - Rotation entry at row 2, column 1.
   * @param {number}       rot22    - Rotation entry at row 2, column 2.
   * @returns {Float32Array}        - The destination matrix.
   * @private
   */
  #writeInverseTo(out, position, scale, rot00, rot01, rot02, rot10, rot11, rot12, rot20, rot21, rot22) {
    const positionX = position.x;
    const positionY = position.y;
    const positionZ = position.z;
    const inverseScaleX = MATH_VIEW_MATRIX.SCALE_INVERSE_NUMERATOR / scale.x;
    const inverseScaleY = MATH_VIEW_MATRIX.SCALE_INVERSE_NUMERATOR / scale.y;
    const inverseScaleZ = MATH_VIEW_MATRIX.SCALE_INVERSE_NUMERATOR / scale.z;
    const a00 = rot00 * inverseScaleX;
    const a01 = rot10 * inverseScaleX;
    const a02 = rot20 * inverseScaleX;
    const a10 = rot01 * inverseScaleY;
    const a11 = rot11 * inverseScaleY;
    const a12 = rot21 * inverseScaleY;
    const a20 = rot02 * inverseScaleZ;
    const a21 = rot12 * inverseScaleZ;
    const a22 = rot22 * inverseScaleZ;
    const translateX = -(a00 * positionX + a01 * positionY + a02 * positionZ);
    const translateY = -(a10 * positionX + a11 * positionY + a12 * positionZ);
    const translateZ = -(a20 * positionX + a21 * positionY + a22 * positionZ);
    out[0] = a00;
    out[1] = a10;
    out[2] = a20;
    out[3] = MATH_MATRIX_VALUES.ZERO;
    out[4] = a01;
    out[5] = a11;
    out[6] = a21;
    out[7] = MATH_MATRIX_VALUES.ZERO;
    out[8] = a02;
    out[9] = a12;
    out[10] = a22;
    out[11] = MATH_MATRIX_VALUES.ZERO;
    out[12] = translateX;
    out[13] = translateY;
    out[14] = translateZ;
    out[15] = MATH_MATRIX_VALUES.UNIT;
    return out;
  }
  /**
   * Checks whether the local transform has changed, since the last cached snapshot.
   *
   * @param {Object} position - Camera position vector.
   * @param {Object} rotation - Euler angles or unit quaternion.
   * @param {Object} scale    - Camera scale vector.
   * @returns {boolean}       - 'True', when local transform differs from cached snapshot.
   * @private
   */
  #isTransformChanged(position, rotation, scale) {
    if (this.#isPositionChanged(position) === true) {
      return true;
    }
    if (this.#isRotationChanged(rotation) === true) {
      return true;
    }
    if (this.#isScaleChanged(scale) === true) {
      return true;
    }
    return false;
  }
  /* eslint-disable indent */
  /**
   * @param {Object} position - Position vector.
   * @returns {boolean}       - 'True', when local position differs from the cached snapshot.
   * @private
   */
  #isPositionChanged(position) {
    return position.x !== this.#cachedPositionX || position.y !== this.#cachedPositionY || position.z !== this.#cachedPositionZ;
  }
  /**
   * @param {Object} rotation - Euler angles or unit quaternion.
   * @returns {boolean}       - 'True', when local rotation differs from the cached snapshot.
   * @private
   */
  #isRotationChanged(rotation) {
    return rotation.x !== this.#cachedRotationX || rotation.y !== this.#cachedRotationY || rotation.z !== this.#cachedRotationZ || (rotation instanceof Quaternion ? rotation.w : null) !== this.#cachedRotationW;
  }
  /**
   * @param {Object} scale - Scale vector.
   * @returns {boolean}    - 'True', when local scale differs from the cached snapshot.
   * @private
   */
  #isScaleChanged(scale) {
    return scale.x !== this.#cachedScaleX || scale.y !== this.#cachedScaleY || scale.z !== this.#cachedScaleZ;
  }
  /* eslint-enable indent */
  /**
   * Stores the current local transform components as a cached snapshot for future comparisons.
   *
   * @param {Object} position - Position vector.
   * @param {Object} rotation - Euler angles or unit quaternion.
   * @param {Object} scale    - Scale vector.
   * @private
   */
  #cacheTransform(position, rotation, scale) {
    this.#cachedPositionX = position.x;
    this.#cachedPositionY = position.y;
    this.#cachedPositionZ = position.z;
    this.#cachedRotationX = rotation.x;
    this.#cachedRotationY = rotation.y;
    this.#cachedRotationZ = rotation.z;
    this.#cachedRotationW = rotation instanceof Quaternion ? rotation.w : null;
    this.#cachedScaleX = scale.x;
    this.#cachedScaleY = scale.y;
    this.#cachedScaleZ = scale.z;
  }
};

// core/constants/light.js
var LIGHT_DEFAULTS = Object.freeze({ ENABLED: true });
var LIGHT_AMBIENT = Object.freeze({ DEFAULT_STRENGTH: 0.2 });
var LIGHT_DIRECTIONAL = Object.freeze({
  DEFAULT_DIRECTIONAL_STRENGTH: 1,
  MIN_DIRECTIONAL_STRENGTH: 0,
  MAX_DIRECTIONAL_STRENGTH: 3,
  MIN_DIRECTION_LENGTH_SQUARED: 0,
  INVERSE_LENGTH_NUMERATOR: 1,
  DEFAULT_ROLL_RADIANS: 0,
  ASIN_CLAMP_MIN: -1,
  ASIN_CLAMP_MAX: 1
});
var LIGHT_DIRECTIONAL_DEFAULT_DIRECTION = Object.freeze([0.5, 0.7, 1]);
var DEFAULT_DIRECTION_LENGTH = Math.hypot(
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.X],
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.Y],
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.Z]
);
var LIGHT_DIRECTIONAL_DEFAULT_NORMALIZED_DIRECTION = Object.freeze([
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.X] / DEFAULT_DIRECTION_LENGTH,
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.Y] / DEFAULT_DIRECTION_LENGTH,
  LIGHT_DIRECTIONAL_DEFAULT_DIRECTION[MATH_VECTOR3_INDEXES.Z] / DEFAULT_DIRECTION_LENGTH
]);

// core/constants/directional-light-material.js
var DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES = Object.freeze({
  POSITION_LOCATION: MATERIAL_ATTRIBUTES.POSITION,
  NORMAL_LOCATION: MATERIAL_ATTRIBUTES.NORMAL
});
var DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS = Object.freeze({
  FINAL_MATRIX: MATERIAL_UNIFORMS.MATRIX,
  WORLD_INVERSE_TRANSPOSE_MATRIX: "u_worldInverseTranspose",
  WORLD_MATRIX: "u_worldMatrix",
  COLOR: MATERIAL_UNIFORMS.COLOR,
  LIGHT_DIRECTION: "u_lightDirection",
  CAMERA_POSITION: "u_cameraPosition",
  AMBIENT_STRENGTH: "u_ambientStrength",
  DIRECTIONAL_STRENGTH: "u_directionalStrength",
  LIGHTING_ENABLED: "u_lightingEnabled",
  OPACITY: MATERIAL_UNIFORMS.OPACITY
});
var DIRECTIONAL_LIGHT_MATERIAL_DEFAULT_COLOR = Object.freeze([0.85, 0.85, 0.85]);
var DIRECTIONAL_LIGHT_MATERIAL_LIGHTING = Object.freeze({
  DEFAULT_LIGHTING_ENABLED: MATERIAL_BOOLEAN_FLOATS.TRUE,
  FLOAT_FALSE: MATERIAL_BOOLEAN_FLOATS.FALSE,
  FLOAT_TRUE: MATERIAL_BOOLEAN_FLOATS.TRUE,
  MIN_LIGHTING_ENABLED: MATERIAL_BOOLEAN_FLOATS.FALSE,
  MAX_LIGHTING_ENABLED: MATERIAL_BOOLEAN_FLOATS.TRUE,
  LIGHTING_ENABLED_THRESHOLD: 0.5
});
var DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT = MATH_LAYOUT.VECTOR3_ELEMENT_COUNT;
var DIRECTIONAL_LIGHT_MATERIAL_CONTEXTS = Object.freeze({
  CONSTRUCTOR: "`DirectionalLightMaterial`",
  COLOR: "`DirectionalLightMaterial.setColor`",
  LIGHT_DIRECTION: "`DirectionalLightMaterial.setLightDirection`"
});
var DIRECTIONAL_LIGHT_MATERIAL_METHOD_TOKEN = "{methodName}";

// core/exception-messages/directional-light-material.js
var DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  WEBGL_CONTEXT_TYPE: "`DirectionalLightMaterial` expects a WebGL2RenderingContext.",
  SHADER_PROGRAM_TYPE: "`DirectionalLightMaterial` expects a ShaderProgram instance.",
  OWNS_SHADER_PROGRAM_TYPE: '`DirectionalLightMaterial` option "ownsShaderProgram" must be a boolean.',
  LIGHT_DIRECTION_LENGTH: "`DirectionalLightMaterial.setLightDirection` expects a non-zero finite vector.",
  AMBIENT_STRENGTH_TYPE: "`DirectionalLightMaterial.setAmbientStrength` expects a finite number.",
  DIRECTIONAL_STRENGTH_TYPE: "`DirectionalLightMaterial.setDirectionalStrength` expects a finite number.",
  DIRECTIONAL_ENABLED_TYPE: "`DirectionalLightMaterial.setDirectionalEnabled` expects a boolean.",
  LIGHTING_ENABLED_TYPE: "`DirectionalLightMaterial.setLightingEnabled` expects a boolean or a finite number.",
  LIGHTING_ENABLED_RANGE: "`DirectionalLightMaterial.setLightingEnabled` expects a value in [0..1].",
  VECTOR3_TYPE: "{methodName} expects a number[] or Float32Array.",
  VECTOR3_COMPONENTS: "{methodName} expects exactly 3 components [x, y, z].",
  VECTOR3_COMPONENTS_FINITE: "{methodName} expects all components to be finite numbers.",
  OPTIONS_OBJECT: "{methodName} expects an options object (plain object)."
});

// core/material/directional-light-material.js
var DirectionalLightMaterial = class _DirectionalLightMaterial extends Material {
  /**
   * Diffuse/base color (RGB).
   *
   * @type {Float32Array}
   * @private
   */
  #color = new Float32Array(DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT);
  /**
   * Directional light direction (world space, normalized).
   *
   * @type {Float32Array}
   * @private
   */
  #lightDirection = new Float32Array(DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT);
  /**
   * Ambient term multiplier.
   *
   * @type {number}
   * @private
   */
  #ambientStrength = LIGHT_AMBIENT.DEFAULT_STRENGTH;
  /**
   * Directional strength multiplier.
   *
   * @type {number}
   * @private
   */
  #directionalStrength = LIGHT_DIRECTIONAL.DEFAULT_DIRECTIONAL_STRENGTH;
  /**
   * Lighting enabled flag stored as a float.
   *
   * @type {number}
   * @private
   */
  #lightingEnabled = DIRECTIONAL_LIGHT_MATERIAL_LIGHTING.DEFAULT_LIGHTING_ENABLED;
  /**
   * Creates a new directional-light material.
   *
   * @param {WebGL2RenderingContext} webglContext                   - WebGL2 rendering context used to create the GPU resources.
   * @param {ShaderProgram} shaderProgram                           - Compiled shader program instance.
   * @param {DirectionalLightMaterialOptions} [options]             - Common material options.
   * @param {DirectionalLightMaterialBaseOptions} [materialOptions] - Material base options.
   */
  constructor(webglContext, shaderProgram, options = {}, materialOptions = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.WEBGL_CONTEXT_TYPE);
    }
    if (!(shaderProgram instanceof ShaderProgram)) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.SHADER_PROGRAM_TYPE);
    }
    _DirectionalLightMaterial.#assertPlainObject(DIRECTIONAL_LIGHT_MATERIAL_CONTEXTS.CONSTRUCTOR, options);
    _DirectionalLightMaterial.#assertPlainObject(DIRECTIONAL_LIGHT_MATERIAL_CONTEXTS.CONSTRUCTOR, materialOptions);
    const { ownsShaderProgram = MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM } = materialOptions;
    if (typeof ownsShaderProgram !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.OWNS_SHADER_PROGRAM_TYPE);
    }
    super(webglContext, shaderProgram, { ownsShaderProgram });
    try {
      this.#initialize(options);
    } catch (error) {
      if (ownsShaderProgram) {
        shaderProgram.dispose();
      }
      throw error;
    }
  }
  /**
   * Uploads per-object uniforms for a draw call. Unified contract for directional-light materials.
   *
   * Renderer passes:
   * - finalMatrix (view projection * world)
   * - worldMatrix
   * - worldInverseTransposeMatrix
   * - cameraPosition
   *
   * @param {Float32Array} finalMatrix                 - View projection * world matrix.
   * @param {Float32Array} worldMatrix                 - World matrix.
   * @param {Float32Array} worldInverseTransposeMatrix - `(world ^ -1) ^ T` used to transform normals.
   * @param {Float32Array} cameraPosition              - Camera position, world space.
   */
  apply(finalMatrix, worldMatrix, worldInverseTransposeMatrix, cameraPosition) {
    const shaderProgram = this.shaderProgram;
    const uniforms = DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.FINAL_MATRIX, finalMatrix);
    shaderProgram.setMatrix4(uniforms.WORLD_INVERSE_TRANSPOSE_MATRIX, worldInverseTransposeMatrix);
    shaderProgram.setVector3(uniforms.COLOR, this.#color);
    shaderProgram.setVector3(uniforms.LIGHT_DIRECTION, this.#lightDirection);
    shaderProgram.setFloat(uniforms.AMBIENT_STRENGTH, this.#ambientStrength);
    shaderProgram.setFloat(uniforms.DIRECTIONAL_STRENGTH, this.#directionalStrength);
    shaderProgram.setFloat(uniforms.LIGHTING_ENABLED, this.#lightingEnabled);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
    this.applyAdditionalUniforms(worldMatrix, cameraPosition);
  }
  /**
   * Hook for subclasses to upload additional per-object uniforms.
   * Default implementation in this class does nothing.
   *
   * @param {Float32Array} worldMatrix    - World matrix.
   * @param {Float32Array} cameraPosition - Camera position, world space.
   * @protected
   */
  applyAdditionalUniforms(worldMatrix, cameraPosition) {
    void worldMatrix;
    void cameraPosition;
  }
  /**
   * Sets the diffuse/base RGB color.
   *
   * @param {Float32Array | number[]} color - [red, green, blue] in [0..1] range.
   */
  setColor(color) {
    _DirectionalLightMaterial.assertVector3(DIRECTIONAL_LIGHT_MATERIAL_CONTEXTS.COLOR, color);
    this.#color.set(color);
  }
  /**
   * Sets the light direction (world space). The direction is normalized internally.
   *
   * @param {Float32Array | number[]} direction - [x, y, z] direction vector (non-zero).
   */
  setLightDirection(direction) {
    _DirectionalLightMaterial.assertVector3(DIRECTIONAL_LIGHT_MATERIAL_CONTEXTS.LIGHT_DIRECTION, direction);
    const directionX = direction[MATH_VECTOR3_INDEXES.X];
    const directionY = direction[MATH_VECTOR3_INDEXES.Y];
    const directionZ = direction[MATH_VECTOR3_INDEXES.Z];
    const directionLengthSquared = directionX * directionX + directionY * directionY + directionZ * directionZ;
    if (!Number.isFinite(directionLengthSquared) || directionLengthSquared <= LIGHT_DIRECTIONAL.MIN_DIRECTION_LENGTH_SQUARED) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.LIGHT_DIRECTION_LENGTH);
    }
    const inverseDirectionLength = LIGHT_DIRECTIONAL.INVERSE_LENGTH_NUMERATOR / Math.sqrt(directionLengthSquared);
    this.#lightDirection[MATH_VECTOR3_INDEXES.X] = directionX * inverseDirectionLength;
    this.#lightDirection[MATH_VECTOR3_INDEXES.Y] = directionY * inverseDirectionLength;
    this.#lightDirection[MATH_VECTOR3_INDEXES.Z] = directionZ * inverseDirectionLength;
  }
  /**
   * Sets ambient strength multiplier.
   *
   * @param {number} value - Ambient multiplier.
   */
  setAmbientStrength(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.AMBIENT_STRENGTH_TYPE);
    }
    this.#ambientStrength = value;
  }
  /**
   * Sets directional strength multiplier.
   *
   * @param {number} value - Directional strength multiplier.
   * @returns {void}
   * @throws {TypeError}     When the value is invalid.
   */
  setDirectionalStrength(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.DIRECTIONAL_STRENGTH_TYPE);
    }
    this.#directionalStrength = value;
  }
  /**
   * Enables or disables the directional light contribution.
   *
   * @param {boolean} enabled - Whether directional lighting should be enabled.
   * @returns {void}
   * @throws {TypeError}        When the value is invalid.
   */
  setDirectionalEnabled(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.DIRECTIONAL_ENABLED_TYPE);
    }
    const light = LIGHT_DIRECTIONAL;
    this.#directionalStrength = enabled ? light.DEFAULT_DIRECTIONAL_STRENGTH : light.MIN_DIRECTIONAL_STRENGTH;
  }
  /**
   * Sets lighting enabled state.
   *
   * @param {boolean | number} enabled - Boolean or a [0..1] numeric flag.
   * @returns {void}
   * @throws {TypeError}                 When the value type is invalid.
   * @throws {RangeError}                When the value is outside [0..1].
   */
  setLightingEnabled(enabled) {
    if (typeof enabled === ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      const floatFlags = MATERIAL_BOOLEAN_FLOATS;
      this.#lightingEnabled = enabled ? floatFlags.TRUE : floatFlags.FALSE;
      return;
    }
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(enabled)) {
      throw new TypeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.LIGHTING_ENABLED_TYPE);
    }
    if (enabled < DIRECTIONAL_LIGHT_MATERIAL_LIGHTING.MIN_LIGHTING_ENABLED || enabled > DIRECTIONAL_LIGHT_MATERIAL_LIGHTING.MAX_LIGHTING_ENABLED) {
      throw new RangeError(DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.LIGHTING_ENABLED_RANGE);
    }
    this.#lightingEnabled = enabled;
  }
  /**
   * @returns {boolean} - Returns current lighting enabled state.
   */
  isLightingEnabled() {
    return this.#lightingEnabled > DIRECTIONAL_LIGHT_MATERIAL_LIGHTING.LIGHTING_ENABLED_THRESHOLD;
  }
  /**
   * @returns {Float32Array} - Returns the internal diffuse/base color buffer.
   */
  get color() {
    return this.#color;
  }
  /**
   * @returns {Float32Array} - Returns the internal normalized light direction buffer.
   */
  get lightDirection() {
    return this.#lightDirection;
  }
  /**
   * @returns {number} - Ambient strength multiplier.
   */
  get ambientStrength() {
    return this.#ambientStrength;
  }
  /**
   * @returns {number} - Returns the directional strength multiplier value.
   */
  getDirectionalStrength() {
    return this.#directionalStrength;
  }
  /**
   * @returns {number} - Getter for the directional strength multiplier.
   */
  get directionalStrength() {
    return this.#directionalStrength;
  }
  /**
   * Formats a directional-light material exception message template.
   *
   * @param {string} messageTemplate - Message template with a `{methodName}` token.
   * @param {string} methodName      - Method name to inject.
   * @returns {string}               - Formatted exception message.
   * @private
   */
  static #formatExceptionMessage(messageTemplate, methodName) {
    return messageTemplate.replace(DIRECTIONAL_LIGHT_MATERIAL_METHOD_TOKEN, () => methodName);
  }
  /**
   * Validates a vector3-like input.
   *
   * @param {string} methodName               - Method name for error messages.
   * @param {Float32Array | number[]} vector3 - Vector to validate.
   */
  static assertVector3(methodName, vector3) {
    if (!Array.isArray(vector3) && !(vector3 instanceof Float32Array)) {
      throw new TypeError(_DirectionalLightMaterial.#formatExceptionMessage(
        DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.VECTOR3_TYPE,
        methodName
      ));
    }
    if (vector3.length !== DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT) {
      throw new TypeError(_DirectionalLightMaterial.#formatExceptionMessage(
        DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.VECTOR3_COMPONENTS,
        methodName
      ));
    }
    if (!Number.isFinite(vector3[MATH_VECTOR3_INDEXES.X]) || !Number.isFinite(vector3[MATH_VECTOR3_INDEXES.Y]) || !Number.isFinite(vector3[MATH_VECTOR3_INDEXES.Z])) {
      throw new TypeError(_DirectionalLightMaterial.#formatExceptionMessage(
        DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.VECTOR3_COMPONENTS_FINITE,
        methodName
      ));
    }
  }
  /**
   * Validates a plain options object.
   *
   * @param {string} methodName - Method or class name for error messages.
   * @param {Object} object     - Object to validate.
   * @private
   */
  static #assertPlainObject(methodName, object) {
    if (object === null || typeof object !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(object)) {
      throw new TypeError(_DirectionalLightMaterial.#formatExceptionMessage(
        DIRECTIONAL_LIGHT_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT,
        methodName
      ));
    }
  }
  /**
   * Initializes common colors and lighting before applying option overrides.
   *
   * @param {DirectionalLightMaterialOptions} options - Initial lighting settings.
   * @private
   */
  #initialize(options) {
    this.#color.set(DIRECTIONAL_LIGHT_MATERIAL_DEFAULT_COLOR);
    this.setLightDirection(LIGHT_DIRECTIONAL_DEFAULT_DIRECTION);
    this.#applyOptions(options);
  }
  /**
   * Applies only the lighting values supplied by the caller.
   *
   * @param {DirectionalLightMaterialOptions} options - Initial lighting settings.
   * @private
   */
  #applyOptions(options) {
    const {
      color,
      lightDirection,
      ambientStrength,
      directionalStrength,
      lightingEnabled
    } = options;
    if (color !== void 0) {
      this.setColor(color);
    }
    if (lightDirection !== void 0) {
      this.setLightDirection(lightDirection);
    }
    if (ambientStrength !== void 0) {
      this.setAmbientStrength(ambientStrength);
    }
    if (directionalStrength !== void 0) {
      this.setDirectionalStrength(directionalStrength);
    }
    if (lightingEnabled !== void 0) {
      this.setLightingEnabled(lightingEnabled);
    }
  }
};

// core/exception-messages/light.js
var LIGHT_EXCEPTION_MESSAGES = Object.freeze({
  ABSTRACT_CONSTRUCTOR: "`Light` is an abstract class and cannot be instantiated directly.",
  ENABLED_TYPE: "`Light.setEnabled` expects a boolean.",
  AMBIENT_STRENGTH_TYPE: "`AmbientLight.setStrength` expects a finite number.",
  DIRECTION_TYPE: "`DirectionalLight.setDirection` expects a number[] or `Float32Array`.",
  DIRECTION_COMPONENTS: "`DirectionalLight.setDirection` expects exactly 3 components.",
  DIRECTION_COMPONENTS_FINITE: "`DirectionalLight.setDirection` expects finite components.",
  DIRECTION_LENGTH: "`DirectionalLight.setDirection` expects a non-zero direction vector.",
  DIRECTIONAL_STRENGTH_TYPE: "`DirectionalLight.setStrength` expects a finite number."
});

// core/light/light.js
var Light = class _Light extends Object3D {
  /**
   * Whether this light is enabled.
   *
   * @type {boolean}
   * @private
   */
  #enabled = LIGHT_DEFAULTS.ENABLED;
  /**
   * Creates a new light. This class is abstract and cannot be instantiated directly.
   *
   * @throws {Error} When attempting to instantiate the abstract `Light` class.
   */
  constructor() {
    super();
    if (new.target === _Light) {
      throw new Error(LIGHT_EXCEPTION_MESSAGES.ABSTRACT_CONSTRUCTOR);
    }
  }
  /**
   * Enables or disables this light.
   *
   * @param {boolean} enabled - When true, the light contributes to rendering.
   * @returns {void}
   * @throws {TypeError} When the value is not a boolean.
   */
  setEnabled(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.ENABLED_TYPE);
    }
    this.#enabled = enabled;
  }
  /**
   * Returns true when the light is enabled.
   *
   * @returns {boolean}
   */
  isEnabled() {
    return this.#enabled;
  }
};

// core/light/directional-light.js
var DirectionalLight = class _DirectionalLight extends Light {
  /**
   * Cached normalized direction buffer.
   *
   * @type {Float32Array}
   * @private
   */
  #direction = new Float32Array(MATH_LAYOUT.VECTOR3_ELEMENT_COUNT);
  /**
   * Directional light strength multiplier.
   *
   * @type {number}
   * @private
   */
  #strength = LIGHT_DIRECTIONAL.DEFAULT_DIRECTIONAL_STRENGTH;
  /**
   * Creates a new directional light with the default direction.
   */
  constructor() {
    super();
    this.setDirection(LIGHT_DIRECTIONAL_DEFAULT_DIRECTION);
    this.#strength = LIGHT_DIRECTIONAL.DEFAULT_DIRECTIONAL_STRENGTH;
  }
  /**
   * Sets the light direction by updating the light rotation.
   *
   * @param {Float32Array | number[]} direction - Direction vector (world space).
   * @returns {void}
   * @throws {TypeError} When the direction is invalid.
   */
  setDirection(direction) {
    _DirectionalLight.#assertVector3(direction);
    const directionX = direction[MATH_VECTOR3_INDEXES.X];
    const directionY = direction[MATH_VECTOR3_INDEXES.Y];
    const directionZ = direction[MATH_VECTOR3_INDEXES.Z];
    const lengthSquared = directionX * directionX + directionY * directionY + directionZ * directionZ;
    if (!Number.isFinite(lengthSquared) || lengthSquared <= LIGHT_DIRECTIONAL.MIN_DIRECTION_LENGTH_SQUARED) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.DIRECTION_LENGTH);
    }
    const inverseLength = LIGHT_DIRECTIONAL.INVERSE_LENGTH_NUMERATOR / Math.sqrt(lengthSquared);
    const normalizedX = directionX * inverseLength;
    const normalizedY = directionY * inverseLength;
    const normalizedZ = directionZ * inverseLength;
    const clampedY = Math.min(LIGHT_DIRECTIONAL.ASIN_CLAMP_MAX, Math.max(LIGHT_DIRECTIONAL.ASIN_CLAMP_MIN, normalizedY));
    const rotationX = -Math.asin(clampedY);
    const rotationY = Math.atan2(normalizedX, normalizedZ);
    this.rotation.x = rotationX;
    this.rotation.y = rotationY;
    this.rotation.z = LIGHT_DIRECTIONAL.DEFAULT_ROLL_RADIANS;
  }
  /**
   * Returns the normalized light direction in world space.
   *
   * @returns {Float32Array}
   */
  getDirection() {
    const worldMatrix = this.worldMatrix;
    const axisX = worldMatrix[MATH_MATRIX4_INDEXES.WORLD_Z_AXIS_X];
    const axisY = worldMatrix[MATH_MATRIX4_INDEXES.WORLD_Z_AXIS_Y];
    const axisZ = worldMatrix[MATH_MATRIX4_INDEXES.WORLD_Z_AXIS_Z];
    const lengthSquared = axisX * axisX + axisY * axisY + axisZ * axisZ;
    if (!Number.isFinite(lengthSquared) || lengthSquared <= LIGHT_DIRECTIONAL.MIN_DIRECTION_LENGTH_SQUARED) {
      this.#direction.set(LIGHT_DIRECTIONAL_DEFAULT_NORMALIZED_DIRECTION);
      return this.#direction;
    }
    const inverseLength = LIGHT_DIRECTIONAL.INVERSE_LENGTH_NUMERATOR / Math.sqrt(lengthSquared);
    this.#direction[MATH_VECTOR3_INDEXES.X] = axisX * inverseLength;
    this.#direction[MATH_VECTOR3_INDEXES.Y] = axisY * inverseLength;
    this.#direction[MATH_VECTOR3_INDEXES.Z] = axisZ * inverseLength;
    return this.#direction;
  }
  /**
   * Sets the directional light strength multiplier.
   *
   * @param {number} strength - Directional strength multiplier.
   * @returns {void}
   * @throws {TypeError} When the strength is invalid.
   */
  setStrength(strength) {
    if (typeof strength !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(strength)) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.DIRECTIONAL_STRENGTH_TYPE);
    }
    this.#strength = Math.min(LIGHT_DIRECTIONAL.MAX_DIRECTIONAL_STRENGTH, Math.max(LIGHT_DIRECTIONAL.MIN_DIRECTIONAL_STRENGTH, strength));
  }
  /**
   * Returns the directional light strength multiplier.
   *
   * @returns {number}
   */
  getStrength() {
    return this.#strength;
  }
  /**
   * Validates a vector3-like input.
   *
   * @param {Float32Array | number[]} vector - Vector to validate.
   * @returns {void}
   * @throws {TypeError} When the vector is invalid.
   * @private
   */
  static #assertVector3(vector) {
    if (!Array.isArray(vector) && !(vector instanceof Float32Array)) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.DIRECTION_TYPE);
    }
    if (vector.length !== MATH_LAYOUT.VECTOR3_ELEMENT_COUNT) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.DIRECTION_COMPONENTS);
    }
    if (!Number.isFinite(vector[MATH_VECTOR3_INDEXES.X]) || !Number.isFinite(vector[MATH_VECTOR3_INDEXES.Y]) || !Number.isFinite(vector[MATH_VECTOR3_INDEXES.Z])) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.DIRECTION_COMPONENTS_FINITE);
    }
  }
};

// core/light/ambient-light.js
var AmbientLight = class extends Light {
  /**
   * Ambient strength multiplier.
   *
   * @type {number}
   * @private
   */
  #strength = LIGHT_AMBIENT.DEFAULT_STRENGTH;
  /**
   * Creates a new ambient light.
   */
  constructor() {
    super();
  }
  /**
   * Sets the ambient strength multiplier.
   *
   * @param {number} strength - Ambient strength.
   * @returns {void}
   * @throws {TypeError} When the strength is invalid.
   */
  setStrength(strength) {
    if (typeof strength !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(strength)) {
      throw new TypeError(LIGHT_EXCEPTION_MESSAGES.AMBIENT_STRENGTH_TYPE);
    }
    this.#strength = strength;
  }
  /**
   * Returns the ambient strength multiplier.
   *
   * @returns {number}
   */
  getStrength() {
    return this.#strength;
  }
};

// core/render/renderer.js
var Renderer = class {
  /**
   * Wrapper around the underlying WebGL2 rendering context.
   * @type {WebGLContext}
   * @private
   */
  #contextWrapper;
  /**
   * Raw WebGL2 rendering context.
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglRenderingContext;
  /**
   * Reused buffer for the view-projection matrix.
   * @type {Float32Array}
   * @private
   */
  #viewProjectionMatrix;
  /**
   * Reused buffer for the per-mesh final matrix (viewProjection * world).
   * @type {Float32Array}
   * @private
   */
  #finalMatrix;
  /**
   * Reused buffer for per-mesh inverse world matrix (world ^ -1).
   * Only computed when the current material requires normal-matrix support.
   *
   * @type {Float32Array}
   * @private
   */
  #worldMatrixInverse;
  /**
   * Reused buffer for per-mesh world inverse transpose matrix ((world ^ -1) ^ T).
   * Used for correct normal transformation under non-uniform scale.
   * Only computed when the current material requires normal-matrix support.
   *
   * @type {Float32Array}
   * @private
   */
  #worldInverseTransposeMatrix;
  /**
   * Reused buffer for the camera position of the current frame.
   *
   * @type {Float32Array}
   * @private
   */
  #cameraPosition;
  /**
   * Reference to the view-projection matrix of the current frame.
   * This is a pointer to a reused `Float32Array`.
   *
   * @type {Float32Array}
   * @private
   */
  #frameViewProjectionMatrix;
  /**
   * Reference to the camera position of the current frame.
   * This is a pointer to a reused `Float32Array`.
   *
   * @type {Float32Array}
   * @private
   */
  #frameCameraPosition;
  /**
   * Cached traversal callback to avoid allocating an inline function every frame.
   *
   * @type {function(Object3D): void}
   * @private
   */
  #traverseCallback;
  /**
   * Reused stack for the light search traversal.
   *
   * @type {Object3D[]}
   * @private
   */
  #lightSearchStack;
  /**
   * Cached active directional light for the current frame.
   *
   * @type {DirectionalLight | null}
   * @private
   */
  #activeDirectionalLight = null;
  /**
   * Cached active ambient light for the current frame.
   *
   * @type {AmbientLight | null}
   * @private
   */
  #activeAmbientLight = null;
  /**
   * @param {WebGLContext} webglContext - Wrapper around the underlying WebGL2 rendering context.
   */
  constructor(webglContext) {
    if (!(webglContext instanceof WebGLContext)) {
      throw new TypeError("Renderer expects a WebGLContext instance.");
    }
    this.#contextWrapper = webglContext;
    this.#webglRenderingContext = this.#contextWrapper.context;
    this.#viewProjectionMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    this.#finalMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    this.#worldMatrixInverse = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    this.#worldInverseTransposeMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    this.#cameraPosition = new Float32Array(MATH_LAYOUT.VECTOR3_ELEMENT_COUNT);
    this.#frameViewProjectionMatrix = this.#viewProjectionMatrix;
    this.#frameCameraPosition = this.#cameraPosition;
    this.#lightSearchStack = [];
    this.#traverseCallback = (x) => this.#renderVisitedObject(x);
  }
  /**
   * Renders the given scene from the point of view of the given camera.
   *
   * @param {Scene} scene                                - Scene graph containing all objects that should be rendered.
   * @param {Camera} camera                              - Camera defining view and projection used for rendering.
   * @param {ResizeToDisplaySizeOptions} [resizeOptions] - Optional canvas resize options.
   */
  render(scene, camera, resizeOptions) {
    if (!(scene instanceof Scene)) {
      throw new TypeError("`Renderer.render` expects a `Scene` instance.");
    }
    if (!(camera instanceof Camera)) {
      throw new TypeError("`Renderer.render` expects a `Camera` derived-instance.");
    }
    if (!this.#contextWrapper.canRender) {
      return;
    }
    const renderingContext = this.#webglRenderingContext;
    this.#contextWrapper.resizeToDisplaySize(resizeOptions);
    this.#contextWrapper.clear();
    const canvas = renderingContext.canvas;
    const aspectRatio = canvas.width / canvas.height;
    camera.setAspectRatio(aspectRatio);
    const projectionMatrix = camera.getProjectionMatrix();
    const viewMatrix = camera.getViewMatrix();
    this.#frameViewProjectionMatrix = Matrix4.multiplyTo(
      this.#viewProjectionMatrix,
      projectionMatrix,
      viewMatrix
    );
    const cameraPosition = camera.position;
    this.#cameraPosition[0] = cameraPosition.x;
    this.#cameraPosition[1] = cameraPosition.y;
    this.#cameraPosition[2] = cameraPosition.z;
    this.#frameCameraPosition = this.#cameraPosition;
    scene.updateWorldMatrix({ parentWorldMatrix: null });
    this.#findActiveLights(scene);
    try {
      scene.traverse(this.#traverseCallback);
    } catch (error) {
      if (!(error instanceof WebGLContextLostError)) {
        throw error;
      }
    }
  }
  /**
   * Renders a single visited scene node during traversal.
   *
   * Only `Mesh` instances are rendered. Other `Object3D` nodes are skipped.
   *
   * @param {Object3D} visitedObject - Visited scene node.
   * @private
   */
  #renderVisitedObject(visitedObject) {
    if (!(visitedObject instanceof Object3D)) {
      return;
    }
    if (!(visitedObject instanceof Mesh)) {
      return;
    }
    const mesh = visitedObject;
    if (mesh.isDisposed) {
      return;
    }
    const renderingContext = this.#webglRenderingContext;
    const geometry = mesh.geometry;
    const material = mesh.material;
    const worldMatrix = mesh.worldMatrix;
    Matrix4.multiplyTo(
      this.#finalMatrix,
      this.#frameViewProjectionMatrix,
      worldMatrix
    );
    if (material instanceof DirectionalLightMaterial) {
      if (this.#activeDirectionalLight) {
        material.setLightDirection(this.#activeDirectionalLight.getDirection());
        material.setDirectionalStrength(this.#activeDirectionalLight.getStrength());
      }
      if (this.#activeAmbientLight) {
        material.setAmbientStrength(this.#activeAmbientLight.getStrength());
      }
    }
    material.use();
    const materialOpacity = material.opacity;
    const isTransparent = materialOpacity < RENDERER_OPACITY.OPAQUE_THRESHOLD;
    if (isTransparent) {
      renderingContext.enable(renderingContext.BLEND);
      renderingContext.blendFunc(renderingContext.SRC_ALPHA, renderingContext.ONE_MINUS_SRC_ALPHA);
      renderingContext.depthMask(false);
    } else {
      renderingContext.disable(renderingContext.BLEND);
      renderingContext.depthMask(true);
    }
    const applyParameterCount = material.apply.length;
    const wantsWorldMatrix = applyParameterCount >= RENDERER_MATERIAL_APPLY_PARAM_COUNTS.WORLD_MATRIX;
    const wantsNormalMatrix = applyParameterCount >= RENDERER_MATERIAL_APPLY_PARAM_COUNTS.WORLD_INVERSE_TRANSPOSE;
    const wantsCameraPosition = applyParameterCount >= RENDERER_MATERIAL_APPLY_PARAM_COUNTS.CAMERA_POSITION;
    if (!wantsWorldMatrix) {
      material.apply(this.#finalMatrix);
    } else if (!wantsNormalMatrix) {
      material.apply(this.#finalMatrix, worldMatrix);
    } else {
      Matrix4.invertTo(this.#worldMatrixInverse, worldMatrix);
      Matrix4.transposeTo(this.#worldInverseTransposeMatrix, this.#worldMatrixInverse);
      if (!wantsCameraPosition) {
        material.apply(this.#finalMatrix, worldMatrix, this.#worldInverseTransposeMatrix);
      } else {
        material.apply(this.#finalMatrix, worldMatrix, this.#worldInverseTransposeMatrix, this.#frameCameraPosition);
      }
    }
    geometry.bind();
    const isWireframeEnabled = material.isWireframeEnabled();
    geometry.bindIndexBuffer(isWireframeEnabled);
    const primitive = geometry.getPrimitive(isWireframeEnabled);
    const mode = resolvePrimitiveMode(renderingContext, primitive);
    const indexCount = geometry.getIndexCount(isWireframeEnabled);
    if (renderingContext.isContextLost()) {
      return;
    }
    renderingContext.drawElements(
      mode,
      indexCount,
      geometry.getIndexComponentType(isWireframeEnabled),
      RENDERER_DRAW.INDEX_BUFFER_OFFSET_BYTES
    );
  }
  /**
   * Finds the active lights for the current frame.
   *
   * @param {Scene} scene - Scene to search.
   * @returns {void}
   * @private
   */
  #findActiveLights(scene) {
    this.#activeDirectionalLight = null;
    this.#activeAmbientLight = null;
    const stack = this.#lightSearchStack;
    stack.length = RENDERER_TRAVERSAL.STACK_EMPTY_LENGTH;
    stack.push(scene);
    while (stack.length > RENDERER_TRAVERSAL.STACK_EMPTY_LENGTH && (this.#activeDirectionalLight === null || this.#activeAmbientLight === null)) {
      const node = stack.pop();
      if (this.#activeDirectionalLight === null && node instanceof DirectionalLight && node.isEnabled()) {
        this.#activeDirectionalLight = node;
      } else if (this.#activeAmbientLight === null && node instanceof AmbientLight && node.isEnabled()) {
        this.#activeAmbientLight = node;
      }
      const children = node.children;
      for (let index = RENDERER_TRAVERSAL.CHILD_LOOP_START_INDEX; index < children.length; index += RENDERER_TRAVERSAL.CHILD_LOOP_INCREMENT) {
        stack.push(children[index]);
      }
    }
  }
};
function resolvePrimitiveMode(renderingContext, primitive) {
  switch (primitive) {
    case PRIMITIVE_TRIANGLES:
      return renderingContext.TRIANGLES;
    case PRIMITIVE_LINES:
      return renderingContext.LINES;
    case PRIMITIVE_LINE_STRIP:
      return renderingContext.LINE_STRIP;
    case PRIMITIVE_LINE_LOOP:
      return renderingContext.LINE_LOOP;
    case PRIMITIVE_POINTS:
      return renderingContext.POINTS;
    default:
      throw new Error(RENDERER_EXCEPTION_MESSAGES.UNKNOWN_PRIMITIVE);
  }
}

// core/constants/perspective-camera.js
var PERSPECTIVE_CAMERA_DEFAULTS = Object.freeze({ DIRTY: true });
var PERSPECTIVE_CAMERA_ERRORS = Object.freeze({
  FIELD_OF_VIEW_TYPE: "`PerspectiveCamera` expects `fieldOfViewRadians` as a number.",
  ASPECT_RATIO_TYPE: "`PerspectiveCamera` expects `aspectRatio` as a number.",
  NEAR_TYPE: "`PerspectiveCamera` expects `near` as a number.",
  FAR_TYPE: "`PerspectiveCamera` expects `far` as a number.",
  FIELD_OF_VIEW_RANGE: "`PerspectiveCamera` expects `0 < fieldOfViewRadians < Math.PI`.",
  ASPECT_RATIO_RANGE: "`PerspectiveCamera` expects a positive `aspect ratio`.",
  CLIPPING_PLANES: "`PerspectiveCamera` expects `0 < near < far`.",
  SET_ASPECT_TYPE: "`PerspectiveCamera.setAspectRatio` expects `aspectRatio` as a number.",
  SET_ASPECT_RANGE: "`PerspectiveCamera.setAspectRatio` expects a positive number."
});

// core/scene/perspective-camera.js
var PerspectiveCamera = class extends Camera {
  /**
   * Vertical field of view in radians.
   *
   * @type {number}
   * @private
   */
  #fieldOfViewRadians;
  /**
   * Viewport aspect ratio (width / height).
   *
   * @type {number}
   * @private
   */
  #aspectRatio;
  /**
   * Distance to the near clipping plane.
   *
   * @type {number}
   * @private
   */
  #near;
  /**
   * Distance to the far clipping plane.
   *
   * @type {number}
   * @private
   */
  #far;
  /**
   * Cached perspective projection matrix.
   *
   * Reused between calls to avoid allocations.
   *
   * @type {Float32Array}
   * @private
   */
  #projectionMatrix;
  /**
   * Indicates that the cached projection matrix must be rebuilt.
   *
   * @type {boolean}
   * @private
   */
  #isProjectionMatrixDirty = PERSPECTIVE_CAMERA_DEFAULTS.DIRTY;
  /**
   * Validation messages selected by the concrete camera class.
   *
   * @type {Object}
   * @private
   */
  #validationMessages;
  /**
   * Creates a perspective camera.
   *
   * @param {number} fieldOfViewRadians - Vertical field of view in radians.
   * @param {number} aspectRatio        - Viewport aspect ratio (width / height).
   * @param {number} near               - Distance to the near clipping plane, must be greater than 0.
   * @param {number} far                - Distance to the far clipping plane, must be greater than near.
   * @throws {TypeError}                - If any argument is not a finite number.
   * @throws {RangeError}               - If the field of view, aspect ratio or clipping distances are invalid.
   */
  constructor(fieldOfViewRadians, aspectRatio, near, far) {
    super();
    this.#validationMessages = new.target.validationMessages;
    if (typeof fieldOfViewRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(fieldOfViewRadians)) {
      throw new TypeError(this.#validationMessages.FIELD_OF_VIEW_TYPE);
    }
    if (typeof aspectRatio !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(aspectRatio)) {
      throw new TypeError(this.#validationMessages.ASPECT_RATIO_TYPE);
    }
    if (typeof near !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(near)) {
      throw new TypeError(this.#validationMessages.NEAR_TYPE);
    }
    if (typeof far !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(far)) {
      throw new TypeError(this.#validationMessages.FAR_TYPE);
    }
    if (fieldOfViewRadians <= MATH_CAMERA_LIMITS.MINIMUM_FIELD_OF_VIEW_RADIANS || fieldOfViewRadians >= MATH_CAMERA_LIMITS.MAXIMUM_FIELD_OF_VIEW_RADIANS) {
      throw new RangeError(this.#validationMessages.FIELD_OF_VIEW_RANGE);
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError(this.#validationMessages.ASPECT_RATIO_RANGE);
    }
    if (near <= MATH_CAMERA_LIMITS.MINIMUM_NEAR_CLIP_DISTANCE || far <= near) {
      throw new RangeError(this.#validationMessages.CLIPPING_PLANES);
    }
    this.#fieldOfViewRadians = fieldOfViewRadians;
    this.#aspectRatio = aspectRatio;
    this.#near = near;
    this.#far = far;
    this.#projectionMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
  }
  /**
   * Validation messages for the concrete perspective camera type.
   *
   * @protected
   * @returns {Object} - Camera-specific validation messages.
   */
  static get validationMessages() {
    return PERSPECTIVE_CAMERA_ERRORS;
  }
  /**
   * Updates the viewport aspect ratio and invalidates the projection cache, when the value changes.
   *
   * @param {number} aspectRatio - New viewport aspect ratio (canvas width divided by canvas height).
   * @returns {void}
   * @throws {TypeError}         - If the aspect ratio is not a finite number.
   * @throws {RangeError}        - If the aspect ratio is not positive.
   */
  setAspectRatio(aspectRatio) {
    if (typeof aspectRatio !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(aspectRatio)) {
      throw new TypeError(this.#validationMessages.SET_ASPECT_TYPE);
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError(this.#validationMessages.SET_ASPECT_RANGE);
    }
    if (aspectRatio === this.#aspectRatio) {
      return;
    }
    this.#aspectRatio = aspectRatio;
    this.#isProjectionMatrixDirty = true;
  }
  /**
   * Returns the cached projection matrix, rebuilding it when needed.
   *
   * @returns {Float32Array} - Cached projection matrix.
   */
  getProjectionMatrix() {
    if (this.#isProjectionMatrixDirty === true) {
      Matrix4.writePerspectiveTo(
        this.#projectionMatrix,
        this.#fieldOfViewRadians,
        this.#aspectRatio,
        this.#near,
        this.#far
      );
      this.#isProjectionMatrixDirty = false;
    }
    return this.#projectionMatrix;
  }
};

// core/constants/geometry-utils.js
var GEOMETRY_COLORS = Object.freeze({
  COMPONENT_COUNT: GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT,
  AUTO_LENGTH: 0
});
var GEOMETRY_INDICES = Object.freeze({
  MAX_UINT16_INDEX_VALUE: 65535,
  VERTEX_COUNT_TO_MAX_INDEX_OFFSET: 1,
  MIN_VERTEX_COUNT: 0,
  FIRST_VERTEX_INDEX: 0,
  SEQUENTIAL_INDEX_INCREMENT: 1,
  TRIANGLE_INDEX_STRIDE: GEOMETRY_LAYOUT.TRIANGLE_INDEX_COUNT
});
var GEOMETRY_EDGE_KEY_SEPARATOR = ",";

// core/geometry/geometry-utils.js
var GeometryUtils = class _GeometryUtils {
  /**
   * Creates a per-vertex RGB buffer from a uniform color or an existing color buffer.
   * A positive `expectedPerVertexLength` overrides the length derived from `vertexCount`.
   *
   * @param {number} vertexCount                   - Total vertex count.
   * @param {Float32Array} colors                  - Uniform RGB color or per-vertex colors.
   * @param {number} [expectedPerVertexLength = 0] - Optional explicit expected buffer length.
   * @returns {Float32Array}                       - A new uniform-color buffer or the supplied per-vertex buffer.
   * @throws {TypeError}                             When colors have an unsupported type or length.
   */
  static createColorsFromSpec(vertexCount, colors, expectedPerVertexLength = GEOMETRY_COLORS.AUTO_LENGTH) {
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("GeometryUtils.createColorsFromSpec expects colors as a Float32Array.");
    }
    const colorConstants = GEOMETRY_COLORS;
    const colorIndexes = GEOMETRY_COLOR_INDEXES;
    const indexConstants = GEOMETRY_INDICES;
    const perVertexLength = expectedPerVertexLength > colorConstants.AUTO_LENGTH ? expectedPerVertexLength : vertexCount * colorConstants.COMPONENT_COUNT;
    if (colors.length === colorConstants.COMPONENT_COUNT) {
      const colorBuffer = new Float32Array(perVertexLength);
      for (let index = indexConstants.FIRST_VERTEX_INDEX; index < vertexCount; index += indexConstants.SEQUENTIAL_INDEX_INCREMENT) {
        const baseIndex = index * colorConstants.COMPONENT_COUNT;
        colorBuffer[baseIndex + colorIndexes.RED] = colors[colorIndexes.RED];
        colorBuffer[baseIndex + colorIndexes.GREEN] = colors[colorIndexes.GREEN];
        colorBuffer[baseIndex + colorIndexes.BLUE] = colors[colorIndexes.BLUE];
      }
      return colorBuffer;
    }
    if (colors.length === perVertexLength) {
      return colors;
    }
    throw new TypeError(
      "GeometryUtils.createColorsFromSpec expects colors length to be {uniform} (uniform) or {vertex} (per-vertex).".replace("{uniform}", String(colorConstants.COMPONENT_COUNT)).replace("{vertex}", String(perVertexLength))
    );
  }
  /**
   * Creates an index buffer using the smallest type required by the vertex count.
   * The largest vertex index is `vertexCount - 1`.
   *
   * @param {number} vertexCount          - Total vertex count.
   * @param {number[]} indices            - Index list.
   * @returns {Uint16Array | Uint32Array} - A new typed index buffer.
   * @throws {TypeError}                    When indices are not an ordinary array.
   */
  static createIndexArray(vertexCount, indices) {
    if (!Array.isArray(indices)) {
      throw new TypeError("GeometryUtils.createIndexArray expects indices as an array of numbers.");
    }
    const indexConstants = GEOMETRY_INDICES;
    const requiresUint32 = vertexCount - indexConstants.VERTEX_COUNT_TO_MAX_INDEX_OFFSET > indexConstants.MAX_UINT16_INDEX_VALUE;
    if (requiresUint32) {
      return new Uint32Array(indices);
    }
    return new Uint16Array(indices);
  }
  /**
   * Creates a sequential index buffer without an intermediate JavaScript array.
   * The buffer contains every vertex index, from zero through `vertexCount - 1`.
   *
   * @param {number} vertexCount          - Total vertex count.
   * @returns {Uint16Array | Uint32Array} - A new sequential index buffer.
   * @throws {TypeError}                    When `vertexCount` is not a finite number.
   * @throws {RangeError}                   When `vertexCount` is negative or non-integer.
   */
  static createSequentialIndexArray(vertexCount) {
    if (typeof vertexCount !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(vertexCount)) {
      throw new TypeError("GeometryUtils.createSequentialIndexArray expects vertexCount as a finite number.");
    }
    const indexConstants = GEOMETRY_INDICES;
    if (!Number.isInteger(vertexCount) || vertexCount < indexConstants.MIN_VERTEX_COUNT) {
      throw new RangeError("GeometryUtils.createSequentialIndexArray expects vertexCount as a non-negative integer.");
    }
    if (vertexCount === indexConstants.MIN_VERTEX_COUNT) {
      return new Uint16Array(indexConstants.MIN_VERTEX_COUNT);
    }
    const requiresUint32 = vertexCount - indexConstants.VERTEX_COUNT_TO_MAX_INDEX_OFFSET > indexConstants.MAX_UINT16_INDEX_VALUE;
    const indexArray = requiresUint32 ? new Uint32Array(vertexCount) : new Uint16Array(vertexCount);
    for (let index = indexConstants.FIRST_VERTEX_INDEX; index < vertexCount; index += indexConstants.SEQUENTIAL_INDEX_INCREMENT) {
      indexArray[index] = index;
    }
    return indexArray;
  }
  /**
   * Creates a wireframe line index buffer from a solid triangle index buffer.
   * Shared edges are included once, regardless of their direction in each triangle.
   *
   * @param {number} vertexCount                        - Total vertex count.
   * @param {Uint16Array | Uint32Array} triangleIndices - Solid triangle indexes.
   * @returns {Uint16Array | Uint32Array}               - Wireframe indexes, with two indexes per edge.
   * @throws {TypeError}                                  When triangle indices have an unsupported type.
   */
  static createWireframeIndicesFromSolidIndices(vertexCount, triangleIndices) {
    if (!(triangleIndices instanceof Uint16Array) && !(triangleIndices instanceof Uint32Array)) {
      throw new TypeError("GeometryUtils.createWireframeIndicesFromSolidIndices expects indices as Uint16Array or Uint32Array.");
    }
    const indexConstants = GEOMETRY_INDICES;
    const triangleIndexes = GEOMETRY_TRIANGLE_INDEXES;
    const edgeSet = /* @__PURE__ */ new Set();
    const lines = [];
    for (let index = indexConstants.FIRST_VERTEX_INDEX; index < triangleIndices.length; index += indexConstants.TRIANGLE_INDEX_STRIDE) {
      const firstVertexIndex = triangleIndices[index + triangleIndexes.FIRST];
      const secondVertexIndex = triangleIndices[index + triangleIndexes.SECOND];
      const thirdVertexIndex = triangleIndices[index + triangleIndexes.THIRD];
      _GeometryUtils.#addEdge(edgeSet, lines, firstVertexIndex, secondVertexIndex);
      _GeometryUtils.#addEdge(edgeSet, lines, secondVertexIndex, thirdVertexIndex);
      _GeometryUtils.#addEdge(edgeSet, lines, thirdVertexIndex, firstVertexIndex);
    }
    return _GeometryUtils.createIndexArray(vertexCount, lines);
  }
  /**
   * Floors a finite segment count and checks the minimum required by a geometry.
   *
   * @param {number} value        - Requested segment count.
   * @param {string} optionName   - Option name included in errors.
   * @param {number} minimumValue - Minimum supported count.
   * @param {string} geometryName - Geometry class name included in errors.
   * @returns {number}            - Validated integer segment count.
   * @throws {TypeError}            When the value is not a finite number.
   * @throws {RangeError}           When the rounded count is below the minimum.
   */
  static normalizeSegmentCount(value, optionName, minimumValue, geometryName) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(`${geometryName} expects ${optionName} as a finite number.`);
    }
    const segmentCount = Math.floor(value);
    if (segmentCount < minimumValue) {
      throw new RangeError(`${geometryName} expects ${optionName} to be >= ${minimumValue}.`);
    }
    return segmentCount;
  }
  /**
   * Adds an undirected edge to the line list, if it has not already been added.
   * Stores the smaller vertex index first so reversed edges have the same key.
   *
   * @param {Set<string>} edgeSet - Keys of edges already added to the buffer.
   * @param {number[]} lines      - Output line index list.
   * @param {number} indexA       - First vertex index.
   * @param {number} indexB       - Second vertex index.
   * @private
   */
  static #addEdge(edgeSet, lines, indexA, indexB) {
    const minVertexIndex = Math.min(indexA, indexB);
    const maxVertexIndex = Math.max(indexA, indexB);
    const edgeKey = String(minVertexIndex) + GEOMETRY_EDGE_KEY_SEPARATOR + String(maxVertexIndex);
    if (edgeSet.has(edgeKey)) {
      return;
    }
    edgeSet.add(edgeKey);
    lines.push(minVertexIndex, maxVertexIndex);
  }
  /**
   * Appends triangles for a rectangular vertex grid in row order.
   * Dimensions and offsets come from normalized geometry options.
   *
   * @param {number[]} indices          - Output triangle indexes.
   * @param {number} columnSegments     - Number of cells per row.
   * @param {number} rowSegments        - Number of cell rows.
   * @param {number} [vertexOffset = 0] - First vertex in the grid.
   * @param {boolean} [reverse = false] - Whether to reverse each triangle's winding.
   */
  static appendGridTriangleIndices(indices, columnSegments, rowSegments, vertexOffset = GEOMETRY_INDICES.FIRST_VERTEX_INDEX, reverse = false) {
    const firstIndex = GEOMETRY_INDICES.FIRST_VERTEX_INDEX;
    const increment = GEOMETRY_INDICES.SEQUENTIAL_INDEX_INCREMENT;
    const rowVertexCount = columnSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const nextOffset = GEOMETRY_GRID.NEXT_VERTEX_OFFSET;
    for (let rowIndex = firstIndex; rowIndex < rowSegments; rowIndex += increment) {
      for (let columnIndex = firstIndex; columnIndex < columnSegments; columnIndex += increment) {
        const topLeft = vertexOffset + rowIndex * rowVertexCount + columnIndex;
        const topRight = topLeft + nextOffset;
        const bottomLeft = topLeft + rowVertexCount;
        const bottomRight = bottomLeft + nextOffset;
        if (reverse) {
          indices.push(topLeft, topRight, bottomLeft);
          indices.push(topRight, bottomRight, bottomLeft);
        } else {
          indices.push(topLeft, bottomLeft, topRight);
          indices.push(topRight, bottomLeft, bottomRight);
        }
      }
    }
  }
};

// core/geometry/generated-geometry.js
var GeneratedGeometry = class extends Geometry {
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {...*} args                           - Arguments passed to the subclass generator.
   */
  constructor(webglContext, ...args) {
    const data = new.target.createGeometryData(...args);
    super(
      webglContext,
      data.positions,
      data.colors,
      data.indicesSolid,
      data.indicesWireframe,
      data.uvs,
      data.normals,
      data.primitiveOptions
    );
  }
  /**
   * Generates CPU buffers before any GPU resources are created.
   * Subclasses define their own input arguments.
   *
   * @returns {GeneratedGeometryData} - Buffers passed to `Geometry`.
   * @throws {Error} When a subclass has not implemented the generator.
   * @abstract
   * @protected
   */
  static createGeometryData() {
    throw new Error("GeneratedGeometry.createGeometryData must be implemented by a subclass.");
  }
};

// core/constants/box-geometry.js
var BOX_DEFAULTS = Object.freeze({
  SIZE: 1,
  SEGMENT_COUNT: 1
});
var BOX_LAYOUT = Object.freeze({
  FACE_COUNT: 6,
  COLORS_PER_FACE_LENGTH: 6 * GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT
});
var BOX_LIMITS = Object.freeze({ MIN_SEGMENT_COUNT: 1 });
var BOX_FACES = Object.freeze([
  // Front (+Z)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.POSITIVE_X,
    axisV: GEOMETRY_DIRECTIONS.POSITIVE_Y,
    normal: GEOMETRY_DIRECTIONS.POSITIVE_Z,
    fixedDimension: "depth",
    sizeU: "width",
    sizeV: "height",
    segmentsU: "widthSegments",
    segmentsV: "heightSegments"
  }),
  // Back (-Z)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.NEGATIVE_X,
    axisV: GEOMETRY_DIRECTIONS.POSITIVE_Y,
    normal: GEOMETRY_DIRECTIONS.NEGATIVE_Z,
    fixedDimension: "depth",
    sizeU: "width",
    sizeV: "height",
    segmentsU: "widthSegments",
    segmentsV: "heightSegments"
  }),
  // Top (+Y)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.POSITIVE_X,
    axisV: GEOMETRY_DIRECTIONS.NEGATIVE_Z,
    normal: GEOMETRY_DIRECTIONS.POSITIVE_Y,
    fixedDimension: "height",
    sizeU: "width",
    sizeV: "depth",
    segmentsU: "widthSegments",
    segmentsV: "depthSegments"
  }),
  // Bottom (-Y)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.POSITIVE_X,
    axisV: GEOMETRY_DIRECTIONS.POSITIVE_Z,
    normal: GEOMETRY_DIRECTIONS.NEGATIVE_Y,
    fixedDimension: "height",
    sizeU: "width",
    sizeV: "depth",
    segmentsU: "widthSegments",
    segmentsV: "depthSegments"
  }),
  // Right (+X)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.NEGATIVE_Z,
    axisV: GEOMETRY_DIRECTIONS.POSITIVE_Y,
    normal: GEOMETRY_DIRECTIONS.POSITIVE_X,
    fixedDimension: "width",
    sizeU: "depth",
    sizeV: "height",
    segmentsU: "depthSegments",
    segmentsV: "heightSegments"
  }),
  // Left (-X)
  Object.freeze({
    axisU: GEOMETRY_DIRECTIONS.POSITIVE_Z,
    axisV: GEOMETRY_DIRECTIONS.POSITIVE_Y,
    normal: GEOMETRY_DIRECTIONS.NEGATIVE_X,
    fixedDimension: "width",
    sizeU: "depth",
    sizeV: "height",
    segmentsU: "depthSegments",
    segmentsV: "heightSegments"
  })
]);

// core/geometry/box-geometry.js
var BoxGeometry = class _BoxGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `BoxGeometryOptions` object.
   *
   * @param {BoxGeometryOptions | number} optionsOrSize - Options object or numeric size.
   * @returns {Required<BoxGeometryOptions>}            - Normalized options.
   * @private
   */
  static #normalizeOptions(optionsOrSize) {
    if (typeof optionsOrSize === ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      return {
        size: optionsOrSize,
        width: optionsOrSize,
        height: optionsOrSize,
        depth: optionsOrSize,
        widthSegments: BOX_DEFAULTS.SEGMENT_COUNT,
        heightSegments: BOX_DEFAULTS.SEGMENT_COUNT,
        depthSegments: BOX_DEFAULTS.SEGMENT_COUNT,
        colors: DEFAULT_VERTEX_COLOR
      };
    }
    if (optionsOrSize === null || typeof optionsOrSize !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("BoxGeometry expects options as an object or a number.");
    }
    const {
      size = BOX_DEFAULTS.SIZE,
      width = size,
      height = size,
      depth = size,
      widthSegments = BOX_DEFAULTS.SEGMENT_COUNT,
      heightSegments = BOX_DEFAULTS.SEGMENT_COUNT,
      depthSegments = BOX_DEFAULTS.SEGMENT_COUNT,
      colors = DEFAULT_VERTEX_COLOR
    } = optionsOrSize;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof depth !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("BoxGeometry expects width, height or depth as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(depth)) {
      throw new RangeError("BoxGeometry expects finite width, height or depth.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("BoxGeometry expects colors as a Float32Array.");
    }
    return {
      size,
      width,
      height,
      depth,
      widthSegments: GeometryUtils.normalizeSegmentCount(widthSegments, "widthSegments", BOX_LIMITS.MIN_SEGMENT_COUNT, "BoxGeometry"),
      heightSegments: GeometryUtils.normalizeSegmentCount(heightSegments, "heightSegments", BOX_LIMITS.MIN_SEGMENT_COUNT, "BoxGeometry"),
      depthSegments: GeometryUtils.normalizeSegmentCount(depthSegments, "depthSegments", BOX_LIMITS.MIN_SEGMENT_COUNT, "BoxGeometry"),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {BoxGeometryOptions | number} [options] - Geometry options.
   * @returns {BoxGeometryData}                     - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const normalized = _BoxGeometry.#normalizeOptions(options);
    const faces = _BoxGeometry.#createFaces(normalized);
    const positions = [];
    const normals = [];
    const uvs = [];
    const faceVertexCounts = [];
    const indicesSolid = [];
    let vertexOffset = MATH_COMMON_VALUES.ZERO;
    for (let faceIndex = MATH_COMMON_VALUES.ZERO; faceIndex < faces.length; faceIndex += MATH_COMMON_VALUES.UNIT) {
      const face = faces[faceIndex];
      const localVertexCount = _BoxGeometry.#appendFaceGrid(
        positions,
        normals,
        uvs,
        indicesSolid,
        vertexOffset,
        face
      );
      faceVertexCounts.push(localVertexCount);
      vertexOffset += localVertexCount;
    }
    const vertexCount = vertexOffset;
    const colors = _BoxGeometry.#createColors(normalized.colors, vertexCount, faceVertexCounts);
    const indicesSolidTyped = GeometryUtils.createIndexArray(vertexCount, indicesSolid);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolidTyped);
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      colors,
      indicesSolid: indicesSolidTyped,
      indicesWireframe
    };
  }
  /**
   * Appends a single face grid to the output buffers.
   *
   * @param {number[]} positions     - Output positions.
   * @param {number[]} normals       - Output normals.
   * @param {number[]} uvs           - Output UVs.
   * @param {number[]} indicesSolid  - Output solid indices (triangles).
   * @param {number} vertexOffset    - Starting vertex index for this face.
   * @param {BoxFaceDefinition} face - Face definition.
   * @returns {number}               - Number of vertices appended for this face.
   * @private
   */
  static #appendFaceGrid(positions, normals, uvs, indicesSolid, vertexOffset, face) {
    const centerOffset = GEOMETRY_GRID.CENTER_OFFSET;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const segmentsU = face.segmentsU;
    const segmentsV = face.segmentsV;
    const uVertexCount = segmentsU + GEOMETRY_GRID.VERTEX_INCREMENT;
    const vVertexCount = segmentsV + GEOMETRY_GRID.VERTEX_INCREMENT;
    for (let vIndex = MATH_COMMON_VALUES.ZERO; vIndex < vVertexCount; vIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = vIndex / segmentsV;
      const vLocalOffset = (vNormalized - centerOffset) * face.sizeV;
      for (let uIndex = MATH_COMMON_VALUES.ZERO; uIndex < uVertexCount; uIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = uIndex / segmentsU;
        const uLocalOffset = (uNormalized - centerOffset) * face.sizeU;
        const positionX = face.axisU[xComponentIndex] * uLocalOffset + face.axisV[xComponentIndex] * vLocalOffset + face.normal[xComponentIndex] * face.fixed;
        const positionY = face.axisU[yComponentIndex] * uLocalOffset + face.axisV[yComponentIndex] * vLocalOffset + face.normal[yComponentIndex] * face.fixed;
        const positionZ = face.axisU[zComponentIndex] * uLocalOffset + face.axisV[zComponentIndex] * vLocalOffset + face.normal[zComponentIndex] * face.fixed;
        positions.push(positionX, positionY, positionZ);
        normals.push(face.normal[xComponentIndex], face.normal[yComponentIndex], face.normal[zComponentIndex]);
        uvs.push(uNormalized, GEOMETRY_UV.V_FLIP_BASE - vNormalized);
      }
    }
    GeometryUtils.appendGridTriangleIndices(indicesSolid, segmentsU, segmentsV, vertexOffset, true);
    return uVertexCount * vVertexCount;
  }
  /**
   * Creates a per-vertex color buffer for the final vertex count.
   *
   * @param {Float32Array} colorsSpec   - Color specification.
   * @param {number} vertexCount        - Total vertex count.
   * @param {number[]} faceVertexCounts - Vertex count for each face, in face order.
   * @returns {Float32Array}            - Per-vertex RGB buffer.
   * @private
   */
  static #createColors(colorsSpec, vertexCount, faceVertexCounts) {
    const colorComponentCount = GEOMETRY_LAYOUT.COLOR_COMPONENT_COUNT;
    const redIndex = GEOMETRY_COLOR_INDEXES.RED;
    const greenIndex = GEOMETRY_COLOR_INDEXES.GREEN;
    const blueIndex = GEOMETRY_COLOR_INDEXES.BLUE;
    if (colorsSpec.length === BOX_LAYOUT.COLORS_PER_FACE_LENGTH) {
      const colorBuffer = new Float32Array(vertexCount * colorComponentCount);
      let vertexBase = MATH_COMMON_VALUES.ZERO;
      for (let faceIndex = MATH_COMMON_VALUES.ZERO; faceIndex < BOX_LAYOUT.FACE_COUNT; faceIndex += MATH_COMMON_VALUES.UNIT) {
        const faceVertexCount = faceVertexCounts[faceIndex];
        const faceColorBase = faceIndex * colorComponentCount;
        const red = colorsSpec[faceColorBase + redIndex];
        const green = colorsSpec[faceColorBase + greenIndex];
        const blue = colorsSpec[faceColorBase + blueIndex];
        for (let i = MATH_COMMON_VALUES.ZERO; i < faceVertexCount; i += MATH_COMMON_VALUES.UNIT) {
          const destinationComponentOffset = (vertexBase + i) * colorComponentCount;
          colorBuffer[destinationComponentOffset + redIndex] = red;
          colorBuffer[destinationComponentOffset + greenIndex] = green;
          colorBuffer[destinationComponentOffset + blueIndex] = blue;
        }
        vertexBase += faceVertexCount;
      }
      return colorBuffer;
    }
    return GeometryUtils.createColorsFromSpec(vertexCount, colorsSpec);
  }
  /**
   * Describes the six outward-facing box grids in their existing face order.
   *
   * @param {Required<BoxGeometryOptions>} normalized - Normalized geometry options.
   * @returns {BoxFaceDefinition[]}
   * @private
   */
  static #createFaces(normalized) {
    const faces = [];
    for (const definition of BOX_FACES) {
      faces.push({
        axisU: definition.axisU,
        axisV: definition.axisV,
        normal: definition.normal,
        fixed: normalized[definition.fixedDimension] / GEOMETRY_SIZES.HALF_SIZE_DIVISOR,
        sizeU: normalized[definition.sizeU],
        sizeV: normalized[definition.sizeV],
        segmentsU: normalized[definition.segmentsU],
        segmentsV: normalized[definition.segmentsV]
      });
    }
    return faces;
  }
};

// core/constants/vertex-color-material.js
var VERTEX_COLOR_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${MATERIAL_ATTRIBUTES.POSITION}) in vec3 a_position;
layout(location = ${MATERIAL_ATTRIBUTES.COLOR}) in vec3 a_color;
uniform mat4 ${MATERIAL_UNIFORMS.MATRIX};
out vec3 v_color;

void main() {
    gl_Position = ${MATERIAL_UNIFORMS.MATRIX} * vec4(a_position, 1.0);
    v_color     = a_color;
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_color;
uniform float ${MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    outColor = vec4(v_color, ${MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/material/vertex-color-material.js
var VertexColorMaterial = class extends Material {
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to compile shaders.
   */
  constructor(webglContext) {
    const sources = VERTEX_COLOR_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
  }
  /**
   * Applies per-object uniforms.
   *
   * @param {Float32Array} matrix4 - Transformation matrix passed as `u_matrix`.
   */
  apply(matrix4) {
    const shaderProgram = this.shaderProgram;
    const uniforms = MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.MATRIX, matrix4);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
  }
};

// core/constants/engine.js
var ENGINE_CAMERA_DEFAULTS = Object.freeze({
  FIELD_OF_VIEW_RADIANS: Math.PI / 4,
  NEAR_CLIPPING_PLANE: 0.1,
  FAR_CLIPPING_PLANE: 100,
  INITIAL_CAMERA_Z: 5,
  INITIAL_CAMERA_ASPECT_RATIO: 1
});
var ENGINE_CANVAS_DEFAULTS = Object.freeze({ FIT_TO_WINDOW: false });
var ENGINE_HELPER_DEFAULTS = Object.freeze({ BOX_SIZE: 1 });
var ENGINE_VALIDATION_LIMITS = Object.freeze({
  MIN_BOX_SIZE_EXCLUSIVE: 0,
  MIN_NUMBER_EXCLUSIVE: 0
});
var ENGINE_TIME = Object.freeze({ MILLISECONDS_TO_SECONDS: 1e-3 });
var ENGINE_STATE_RESET = Object.freeze({
  ANIMATION_FRAME_ID: 0,
  TIME_SECONDS: 0
});

// core/engine/engine.js
var Engine = class _Engine {
  /**
   * WebGL context wrapper used by the engine.
   *
   * @type {WebGLContext}
   * @private
   */
  #contextWrapper;
  /**
   * Renderer instance used to draw the scene.
   *
   * @type {Renderer}
   * @private
   */
  #renderer;
  /**
   * Root scene node used by the engine.
   *
   * @type {Scene}
   * @private
   */
  #scene;
  /**
   * Active camera used by the engine renderer.
   *
   * @type {Camera}
   * @private
   */
  #camera;
  /**
   * When true, the engine uses the browser window size as the render target size source.
   * This is passed to the renderer via resize options on each frame.
   *
   * @type {boolean}
   * @private
   */
  #fitToWindow;
  /**
   * Records the request to run, including time spent waiting for context restoration.
   *
   * @type {boolean}
   * @private
   */
  #started = false;
  /**
   * Identifies the current animation loop. Pausing invalidates even a queued callback.
   *
   * @type {FrameRequestCallback | null}
   * @private
   */
  #activeLoop = null;
  /**
   * Suspend scheduling without discarding the callback or elapsed animation time.
   *
   * @private
   */
  #pause = () => {
    if (this.#activeLoop) {
      window.cancelAnimationFrame(this.#requestAnimationFrameId);
      this.#requestAnimationFrameId = ENGINE_STATE_RESET.ANIMATION_FRAME_ID;
      this.#activeLoop = null;
      this.#lastTimeSeconds = null;
    }
  };
  /**
   * Schedule a fresh loop only after the shared context has restored its defaults.
   *
   * @private
   */
  #resume = () => {
    if (this.#activeLoop || !this.#contextWrapper.canRender) {
      return;
    }
    const loop = (timestampMilliseconds) => this.#renderFrame(timestampMilliseconds, loop);
    this.#activeLoop = loop;
    this.#requestAnimationFrameId = window.requestAnimationFrame(loop);
  };
  /**
   * Stores the active `requestAnimationFrame` id.
   * A reset value (usually `0`) indicates, that no frame is currently scheduled.
   *
   * @type {number}
   * @private
   */
  #requestAnimationFrameId = ENGINE_STATE_RESET.ANIMATION_FRAME_ID;
  /**
   * Previous frame timestamp in seconds, or null before the first frame of a run or resume.
   *
   * @type {number | null}
   * @private
   */
  #lastTimeSeconds = null;
  /**
   * Animation time accumulated only between consecutive active frames.
   *
   * @type {number}
   * @private
   */
  #elapsedSeconds = ENGINE_STATE_RESET.TIME_SECONDS;
  /**
   * Optional per-frame callback invoked by `Engine.start(callback)`.
   *
   * @type {EngineFrameCallback | null}
   * @private
   */
  #frameCallback = null;
  /**
   * Cached resize options object passed to the renderer.
   * Reused between frames to avoid unnecessary allocations.
   *
   * @type {{ fitToWindow: boolean }}
   * @private
   */
  #resizeOptions = { fitToWindow: ENGINE_CANVAS_DEFAULTS.FIT_TO_WINDOW };
  /**
   * @param {HTMLCanvasElement} canvas - Canvas used for rendering.
   * @param {EngineOptions} [options]  - Engine options.
   */
  constructor(canvas, options = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Engine expects an HTMLCanvasElement.");
    }
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("Engine expects an options object (plain object).");
    }
    const {
      fieldOfViewRadians = ENGINE_CAMERA_DEFAULTS.FIELD_OF_VIEW_RADIANS,
      near = ENGINE_CAMERA_DEFAULTS.NEAR_CLIPPING_PLANE,
      far = ENGINE_CAMERA_DEFAULTS.FAR_CLIPPING_PLANE,
      initialCameraZ = ENGINE_CAMERA_DEFAULTS.INITIAL_CAMERA_Z,
      fitToWindow = ENGINE_CANVAS_DEFAULTS.FIT_TO_WINDOW
    } = options;
    if (typeof fieldOfViewRadians !== "number" || fieldOfViewRadians <= ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE) {
      throw new RangeError("Engine option `fieldOfViewRadians` must be a positive number.");
    }
    if (typeof near !== "number" || typeof far !== "number" || near <= ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE || far <= ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE || near >= far) {
      throw new RangeError("Engine options `near` and `far` must be positive numbers and near < far.");
    }
    if (!Number.isFinite(initialCameraZ)) {
      throw new TypeError("Engine option `initialCameraZ` must be a number.");
    }
    if (typeof fitToWindow !== "boolean") {
      throw new TypeError("Engine option `fitToWindow` must be a boolean.");
    }
    this.#fitToWindow = fitToWindow;
    this.#contextWrapper = new WebGLContext(canvas);
    this.#renderer = new Renderer(this.#contextWrapper);
    this.#scene = new Scene();
    this.#camera = new PerspectiveCamera(fieldOfViewRadians, ENGINE_CAMERA_DEFAULTS.INITIAL_CAMERA_ASPECT_RATIO, near, far);
    this.#camera.position.z = initialCameraZ;
  }
  /**
   * Creates an engine for the supplied canvas. Also available as `GeraWebGL.createEngine`.
   *
   * @param {HTMLCanvasElement} canvas - Canvas used for rendering.
   * @param {EngineOptions} [options]  - Engine options.
   * @returns {Engine}                 - A new engine instance.
   */
  static create(canvas, options) {
    return new _Engine(canvas, options);
  }
  /** @returns {WebGLContext} */
  get context() {
    return this.#contextWrapper;
  }
  /** @returns {WebGL2RenderingContext} */
  get webglRenderingContext() {
    return this.#contextWrapper.context;
  }
  /** @returns {Renderer} */
  get renderer() {
    return this.#renderer;
  }
  /** @returns {Scene} */
  get scene() {
    return this.#scene;
  }
  /** @returns {Camera} */
  get camera() {
    return this.#camera;
  }
  /**
   * Creates a box mesh using: `BoxGeometry` + `VertexColorMaterial` by default.
   *
   * Ownership rules: geometry is created internally => mesh owns geometry.
   * Material: if not provided then Mesh owns created `VertexColorMaterial`,
   * if provided then Mesh does NOT own the material (shared user resource).
   *
   * @param {CreateBoxMeshOptions} [options] - Box mesh options.
   * @returns {Mesh}
   */
  createBoxMesh(options = {}) {
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("`Engine.createBoxMesh` expects an options object (plain object).");
    }
    const { size = ENGINE_HELPER_DEFAULTS.BOX_SIZE, material } = options;
    if (typeof size !== "number" || size <= ENGINE_VALIDATION_LIMITS.MIN_BOX_SIZE_EXCLUSIVE) {
      throw new RangeError("`Engine.createBoxMesh` option `size` must be a positive number.");
    }
    if (material !== void 0 && !(material instanceof Material)) {
      throw new TypeError("`Engine.createBoxMesh` option `material` must be a `Material` instance.");
    }
    const geometry = new BoxGeometry(this.webglRenderingContext, { size });
    const isUserMaterial = material !== void 0;
    const usedMaterial = isUserMaterial ? material : new VertexColorMaterial(this.webglRenderingContext);
    const meshOwnershipFlags = { ownsGeometry: true, ownsMaterial: !isUserMaterial };
    return new Mesh(geometry, usedMaterial, meshOwnershipFlags);
  }
  /**
   * Renders a single frame.
   */
  render() {
    this.#resizeOptions.fitToWindow = this.#fitToWindow;
    this.#renderer.render(this.#scene, this.#camera, this.#resizeOptions);
  }
  /**
   * Starts the `requestAnimationFrame` loop.
   * Context loss pauses the loop. A start during loss waits for restoration.
   *
   * The first resumed frame has zero delta and retains the previous animation time.
   * Repeated starts are ignored until stop, including while paused.
   * Restarting inside the frame callback skips the old frame and resets timing for the new loop.
   *
   * @param {EngineFrameCallback} [frameCallback] - Optional per-frame callback.
   */
  start(frameCallback) {
    if (frameCallback !== void 0 && typeof frameCallback !== "function") {
      throw new TypeError("Engine.start expects a function callback or undefined.");
    }
    if (this.#started) {
      return;
    }
    const canvas = this.webglRenderingContext.canvas;
    this.#started = true;
    this.#frameCallback = frameCallback || null;
    this.#elapsedSeconds = ENGINE_STATE_RESET.TIME_SECONDS;
    canvas.addEventListener(WEBGL_CONTEXT_EVENTS.LOST, this.#pause);
    canvas.addEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, this.#resume);
    this.#resume();
  }
  /**
   * Stops the loop and cancels any pending automatic resume.
   */
  stop() {
    if (!this.#started) {
      return;
    }
    const canvas = this.webglRenderingContext.canvas;
    canvas.removeEventListener(WEBGL_CONTEXT_EVENTS.LOST, this.#pause);
    canvas.removeEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, this.#resume);
    this.#pause();
    this.#started = false;
    this.#frameCallback = null;
  }
  /**
   * Sets the active camera used by the engine renderer.
   *
   * @param {Camera} camera - New active camera instance.
   */
  setCamera(camera) {
    if (!(camera instanceof Camera)) {
      throw new TypeError("`Engine.setCamera` expects a `Camera` instance (including the derived types).");
    }
    this.#camera = camera;
  }
  /**
   * A native loss may precede the canvas event or occur inside the frame callback.
   *
   * @param {FrameRequestCallback} loop - Callback that owns this frame.
   * @returns {boolean}                 - Whether this frame may continue.
   * @private
   */
  #canRunFrame(loop) {
    if (this.#activeLoop !== loop) {
      return false;
    }
    if (!this.#contextWrapper.canRender) {
      this.#pause();
      return false;
    }
    return true;
  }
  /**
   * @param {number} timestampMilliseconds - `requestAnimationFrame` timestamp in milliseconds.
   * @param {FrameRequestCallback} loop    - Callback that scheduled this frame.
   * @private
   */
  #renderFrame(timestampMilliseconds, loop) {
    if (!this.#canRunFrame(loop)) {
      return;
    }
    const timeSeconds = timestampMilliseconds * ENGINE_TIME.MILLISECONDS_TO_SECONDS;
    const deltaTimeSeconds = timeSeconds - (this.#lastTimeSeconds ?? timeSeconds);
    this.#lastTimeSeconds = timeSeconds;
    this.#elapsedSeconds += deltaTimeSeconds;
    try {
      if (this.#frameCallback) {
        this.#frameCallback(deltaTimeSeconds, this.#elapsedSeconds, this);
      }
      if (this.#canRunFrame(loop)) {
        this.render();
      }
    } catch (error) {
      if (error instanceof WebGLContextLostError && !this.#contextWrapper.canRender) {
        this.#pause();
        return;
      }
      if (this.#activeLoop === loop) {
        this.stop();
      }
      throw error;
    }
    if (this.#canRunFrame(loop)) {
      this.#requestAnimationFrameId = window.requestAnimationFrame(loop);
    }
  }
};

// core/constants/orthographic-camera.js
var ORTHOGRAPHIC_CAMERA_DEFAULTS = Object.freeze({
  VIEW_SIZE: null,
  ASPECT_RATIO: MATH_COMMON_VALUES.UNIT,
  DIRTY: true
});
var ORTHOGRAPHIC_CAMERA_VALUES = Object.freeze({
  MINIMUM_VIEW_SIZE: MATH_COMMON_VALUES.ZERO,
  HALF_MULTIPLIER: 0.5
});
var ORTHOGRAPHIC_CAMERA_OPTION_KEYS = Object.freeze({ VIEW_SIZE: "viewSize" });
var ORTHOGRAPHIC_CAMERA_ERRORS = Object.freeze({
  OPTIONS_ARRAY: "`OrthographicCamera` expects options as a plain object, not an array.",
  OPTIONS_TYPE: "`OrthographicCamera` expects options as a plain object.",
  BOUNDS_TYPE: "`OrthographicCamera` expects numeric arguments in bounds mode.",
  BOUNDS_WIDTH: "`OrthographicCamera` expects `left !== right`.",
  BOUNDS_HEIGHT: "`OrthographicCamera` expects `bottom !== top`.",
  BOUNDS_DEPTH: "`OrthographicCamera` expects `near < far`.",
  VIEW_SIZE_TYPE: "`OrthographicCamera` expects numeric arguments in view-size mode.",
  VIEW_SIZE: "`OrthographicCamera` expects `viewSize` to be a positive number.",
  ASPECT_RATIO: "`OrthographicCamera` expects `aspectRatio` to be a positive number.",
  VIEW_SIZE_DEPTH: "`OrthographicCamera` expects `near < far`.",
  VIEW_SIZE_EXTENTS: "`OrthographicCamera` expects finite view-size bounds.",
  SET_ASPECT_TYPE: "`OrthographicCamera.setAspectRatio` expects `aspectRatio` as a number.",
  SET_ASPECT_RANGE: "`OrthographicCamera.setAspectRatio` expects `aspectRatio` to be a positive number.",
  PROJECTION_NONFINITE: "`OrthographicCamera.getProjectionMatrix` expects a finite projection matrix."
});

// core/scene/orthographic-camera.js
var OrthographicCamera = class extends Camera {
  /**
   * Projection bounds: left plane.
   *
   * @type {number}
   * @private
   */
  #left;
  /**
   * Projection bounds: right plane.
   *
   * @type {number}
   * @private
   */
  #right;
  /**
   * Projection bounds: bottom plane.
   *
   * @type {number}
   * @private
   */
  #bottom;
  /**
   * Projection bounds: top plane.
   *
   * @type {number}
   * @private
   */
  #top;
  /**
   * Near clipping plane distance.
   *
   * @type {number}
   * @private
   */
  #near;
  /**
   * Far clipping plane distance.
   *
   * @type {number}
   * @private
   */
  #far;
  /**
   * When not null, camera uses view-size mode.
   * Represents the height of the orthographic volume in world units.
   *
   * @type {number | null}
   * @private
   */
  #viewSize = ORTHOGRAPHIC_CAMERA_DEFAULTS.VIEW_SIZE;
  /**
   * Aspect ratio used in view-size mode (width / height).
   *
   * @type {number}
   * @private
   */
  #aspectRatio = ORTHOGRAPHIC_CAMERA_DEFAULTS.ASPECT_RATIO;
  /**
   * Cached projection matrix buffer.
   * Reused between frames to avoid allocations.
   *
   * @type {Float32Array}
   * @private
   */
  #projectionMatrix;
  /**
   * When true, projection matrix must be recomputed.
   *
   * @type {boolean}
   * @private
   */
  #isProjectionMatrixDirty = ORTHOGRAPHIC_CAMERA_DEFAULTS.DIRTY;
  /**
   * Creates an orthographic camera.
   *
   * @param {number | Object} leftOrOptions - Either left bound (number) or an options object.
   * @param {number} [right]                - Right bound (explicit bounds mode).
   * @param {number} [bottom]               - Bottom bound (explicit bounds mode).
   * @param {number} [top]                  - Top bound (explicit bounds mode).
   * @param {number} [near]                 - Near clipping plane distance.
   * @param {number} [far]                  - Far clipping plane distance.
   */
  constructor(leftOrOptions, right, bottom, top, near, far) {
    super();
    this.#projectionMatrix = new Float32Array(MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT);
    if (leftOrOptions !== null && typeof leftOrOptions === "object") {
      if (Array.isArray(leftOrOptions) === true) {
        throw new TypeError(ORTHOGRAPHIC_CAMERA_ERRORS.OPTIONS_ARRAY);
      }
      const optionsPrototype = Object.getPrototypeOf(leftOrOptions);
      if (optionsPrototype !== Object.prototype && optionsPrototype !== null) {
        throw new TypeError(ORTHOGRAPHIC_CAMERA_ERRORS.OPTIONS_TYPE);
      }
      this.#initFromOptions(leftOrOptions);
      return;
    }
    this.#initFromBounds(
      leftOrOptions,
      right,
      bottom,
      top,
      near,
      far
    );
  }
  /**
   * Updates the aspect ratio (width / height). Only affects the camera in view-size mode.
   *
   * @param {number} aspectRatio - New viewport aspect ratio (canvas width divided by canvas height).
   */
  setAspectRatio(aspectRatio) {
    if (!Number.isFinite(aspectRatio)) {
      throw new TypeError(ORTHOGRAPHIC_CAMERA_ERRORS.SET_ASPECT_TYPE);
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.SET_ASPECT_RANGE);
    }
    if (this.#viewSize === ORTHOGRAPHIC_CAMERA_DEFAULTS.VIEW_SIZE) {
      return;
    }
    if (aspectRatio === this.#aspectRatio) {
      return;
    }
    this.#validateViewExtents(this.#viewSize, aspectRatio);
    this.#aspectRatio = aspectRatio;
    this.#recomputeBoundsFromViewSize();
    this.#isProjectionMatrixDirty = true;
  }
  /**
   * Returns the projection matrix for this camera.
   * The returned matrix is cached and reused between calls.
   *
   * @returns {Float32Array} - Cached projection matrix.
   */
  getProjectionMatrix() {
    if (this.#isProjectionMatrixDirty === true) {
      Matrix4.writeOrthographicTo(
        this.#projectionMatrix,
        this.#left,
        this.#right,
        this.#bottom,
        this.#top,
        this.#near,
        this.#far
      );
      if (!this.#projectionMatrix.every(Number.isFinite)) {
        throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.PROJECTION_NONFINITE);
      }
      this.#isProjectionMatrixDirty = false;
    }
    return this.#projectionMatrix;
  }
  /**
   * @param {Object} options - Initialization options.
   * @private
   */
  #initFromOptions(options) {
    const hasViewSize = Object.prototype.hasOwnProperty.call(options, ORTHOGRAPHIC_CAMERA_OPTION_KEYS.VIEW_SIZE);
    if (hasViewSize === true) {
      this.#initFromViewSize(
        options.viewSize,
        options.aspectRatio,
        options.near,
        options.far
      );
      return;
    }
    this.#initFromBounds(
      options.left,
      options.right,
      options.bottom,
      options.top,
      options.near,
      options.far
    );
  }
  /**
   * @param {number} left   - Left plane.
   * @param {number} right  - Right plane.
   * @param {number} bottom - Bottom plane.
   * @param {number} top    - Top plane.
   * @param {number} near   - Near clipping plane distance.
   * @param {number} far    - Far clipping plane distance.
   * @private
   */
  #initFromBounds(left, right, bottom, top, near, far) {
    if (!Number.isFinite(left) || !Number.isFinite(right) || !Number.isFinite(bottom) || !Number.isFinite(top) || !Number.isFinite(near) || !Number.isFinite(far)) {
      throw new TypeError(ORTHOGRAPHIC_CAMERA_ERRORS.BOUNDS_TYPE);
    }
    if (left === right) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.BOUNDS_WIDTH);
    }
    if (bottom === top) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.BOUNDS_HEIGHT);
    }
    if (far <= near) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.BOUNDS_DEPTH);
    }
    this.#viewSize = ORTHOGRAPHIC_CAMERA_DEFAULTS.VIEW_SIZE;
    this.#left = left;
    this.#right = right;
    this.#bottom = bottom;
    this.#top = top;
    this.#near = near;
    this.#far = far;
    this.#isProjectionMatrixDirty = true;
  }
  /**
   * @param {number} viewSize    - Height of the view volume in world units.
   * @param {number} aspectRatio - Viewport aspect ratio (width / height).
   * @param {number} near        - Near clipping plane distance.
   * @param {number} far         - Far clipping plane distance.
   * @private
   */
  #initFromViewSize(viewSize, aspectRatio, near, far) {
    if (!Number.isFinite(viewSize) || !Number.isFinite(aspectRatio) || !Number.isFinite(near) || !Number.isFinite(far)) {
      throw new TypeError(ORTHOGRAPHIC_CAMERA_ERRORS.VIEW_SIZE_TYPE);
    }
    if (viewSize <= ORTHOGRAPHIC_CAMERA_VALUES.MINIMUM_VIEW_SIZE) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.VIEW_SIZE);
    }
    if (aspectRatio <= MATH_CAMERA_LIMITS.MINIMUM_ASPECT_RATIO) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.ASPECT_RATIO);
    }
    if (far <= near) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.VIEW_SIZE_DEPTH);
    }
    this.#validateViewExtents(viewSize, aspectRatio);
    this.#viewSize = viewSize;
    this.#aspectRatio = aspectRatio;
    this.#near = near;
    this.#far = far;
    this.#recomputeBoundsFromViewSize();
    this.#isProjectionMatrixDirty = true;
  }
  /**
   * Validates that the view-size mode produces finite horizontal and vertical extents.
   *
   * @param {number} viewSize    - View height in world units.
   * @param {number} aspectRatio - View width-to-height ratio.
   * @returns {void}
   * @private
   */
  #validateViewExtents(viewSize, aspectRatio) {
    const halfHeight = viewSize * ORTHOGRAPHIC_CAMERA_VALUES.HALF_MULTIPLIER;
    const halfWidth = halfHeight * aspectRatio;
    if (!Number.isFinite(halfWidth) || halfHeight <= ORTHOGRAPHIC_CAMERA_VALUES.MINIMUM_VIEW_SIZE || halfWidth <= ORTHOGRAPHIC_CAMERA_VALUES.MINIMUM_VIEW_SIZE) {
      throw new RangeError(ORTHOGRAPHIC_CAMERA_ERRORS.VIEW_SIZE_EXTENTS);
    }
  }
  /**
   * Recomputes `left/right/top/bottom` based on current `viewSize` and `aspectRatio`.
   *
   * @returns {void}
   * @private
   */
  #recomputeBoundsFromViewSize() {
    const halfHeight = this.#viewSize * ORTHOGRAPHIC_CAMERA_VALUES.HALF_MULTIPLIER;
    const halfWidth = halfHeight * this.#aspectRatio;
    this.#left = -halfWidth;
    this.#right = halfWidth;
    this.#bottom = -halfHeight;
    this.#top = halfHeight;
  }
};

// core/constants/person-camera.js
var PERSON_CAMERA_MODES = Object.freeze({
  NORMAL: 0,
  BOBBING: 1
});
var PERSON_CAMERA_ALLOWED_MODES = Object.freeze(
  Object.values(PERSON_CAMERA_MODES)
);

// core/constants/first-person-camera.js
var FIRST_PERSON_CAMERA_DEFAULTS = Object.freeze({
  FIELD_OF_VIEW_RADIANS: Math.PI / 4,
  ASPECT_RATIO: MATH_COMMON_VALUES.UNIT,
  NEAR: 0.1,
  FAR: 200,
  MODE: PERSON_CAMERA_MODES.NORMAL
});
var FIRST_PERSON_CAMERA_ERRORS = Object.freeze({
  OPTIONS_TYPE: "`FirstPersonCamera` expects `options` as a plain object.",
  FIELD_OF_VIEW_TYPE: "`FirstPersonCamera` expects `fieldOfViewRadians` as a number.",
  ASPECT_RATIO_TYPE: "`FirstPersonCamera` expects `aspectRatio` as a number.",
  NEAR_TYPE: "`FirstPersonCamera` expects `near` as a number.",
  FAR_TYPE: "`FirstPersonCamera` expects `far` as a number.",
  FIELD_OF_VIEW_RANGE: "`FirstPersonCamera` expects `0 < fieldOfViewRadians < Math.PI`.",
  ASPECT_RATIO_RANGE: "`FirstPersonCamera` expects `aspectRatio` to be a positive number.",
  CLIPPING_PLANES: "`FirstPersonCamera` expects `0 < near < far`.",
  MODE: "`FirstPersonCamera` expects `mode` to be a valid value from `FirstPersonCamera.Modes`.",
  SET_MODE: "`FirstPersonCamera.setMode` expects a valid mode from `FirstPersonCamera.Modes`.",
  SET_ASPECT_TYPE: "`FirstPersonCamera.setAspectRatio` expects `aspectRatio` as a number.",
  SET_ASPECT_RANGE: "`FirstPersonCamera.setAspectRatio` expects a positive number."
});

// core/scene/person-camera.js
var PersonCamera = class extends PerspectiveCamera {
  /**
   * Current operating mode.
   *
   * @type {PersonCameraMode}
   * @private
   */
  #mode;
  /**
   * Error message for invalid updates of the camera mode.
   *
   * @type {string}
   * @private
   */
  #setModeError;
  /**
   * Initializes a perspective camera with shared mode handling.
   *
   * @param {Object} options  - Camera options.
   * @param {Object} defaults - Defaults for the concrete camera class.
   * @throws {TypeError}      - If options or projection parameters are invalid.
   * @throws {RangeError}     - If projection parameters or the mode are out of range.
   */
  constructor(options, defaults) {
    const errors = new.target.validationMessages;
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(errors.OPTIONS_TYPE);
    }
    const optionsPrototype = Object.getPrototypeOf(options);
    if (optionsPrototype !== Object.prototype && optionsPrototype !== null) {
      throw new TypeError(errors.OPTIONS_TYPE);
    }
    const {
      fieldOfViewRadians = defaults.FIELD_OF_VIEW_RADIANS,
      aspectRatio = defaults.ASPECT_RATIO,
      near = defaults.NEAR,
      far = defaults.FAR,
      mode = defaults.MODE
    } = options;
    super(fieldOfViewRadians, aspectRatio, near, far);
    if (!PERSON_CAMERA_ALLOWED_MODES.includes(mode)) {
      throw new RangeError(errors.MODE);
    }
    this.#mode = mode;
    this.#setModeError = errors.SET_MODE;
  }
  /**
   * Supported first-person and third-person camera modes.
   *
   * @returns {{ NORMAL: PersonCameraMode, BOBBING: PersonCameraMode }} - Shared mode values.
   */
  static get Modes() {
    return PERSON_CAMERA_MODES;
  }
  /**
   * Returns the current operating mode.
   *
   * @returns {PersonCameraMode} - Current camera mode.
   */
  get mode() {
    return this.#mode;
  }
  /**
   * Updates the operating mode without affecting projection or view matrices.
   *
   * @param {PersonCameraMode} mode - New camera mode.
   * @returns {void}
   * @throws {RangeError}           - If the mode is unsupported.
   */
  setMode(mode) {
    if (!PERSON_CAMERA_ALLOWED_MODES.includes(mode)) {
      throw new RangeError(this.#setModeError);
    }
    this.#mode = mode;
  }
};

// core/scene/first-person-camera.js
var FirstPersonCamera = class extends PersonCamera {
  /**
   * Creates a first-person perspective camera.
   *
   * @param {FirstPersonCameraOptions} [options = {}] - Camera options.
   * @throws {TypeError}                              - If options are not a plain object or a numeric value is not finite.
   * @throws {RangeError}                             - If projection parameters or camera mode are invalid.
   */
  constructor(options = {}) {
    super(options, FIRST_PERSON_CAMERA_DEFAULTS);
  }
  /**
   * Validation messages for first-person camera parameters.
   *
   * @protected
   * @returns {Object} - Camera-specific validation messages.
   */
  static get validationMessages() {
    return FIRST_PERSON_CAMERA_ERRORS;
  }
  /**
   * Supported first-person camera modes.
   *
   * @returns {{ NORMAL: PersonCameraMode, BOBBING: PersonCameraMode }} - Supported mode values.
   */
  static get Modes() {
    return super.Modes;
  }
};

// core/constants/third-person-camera.js
var THIRD_PERSON_CAMERA_DEFAULTS = Object.freeze({
  FIELD_OF_VIEW_RADIANS: Math.PI / 4,
  ASPECT_RATIO: MATH_COMMON_VALUES.UNIT,
  NEAR: 0.1,
  FAR: 200,
  MODE: PERSON_CAMERA_MODES.NORMAL
});
var THIRD_PERSON_CAMERA_ERRORS = Object.freeze({
  OPTIONS_TYPE: "`ThirdPersonCamera` expects `options` as a plain object.",
  FIELD_OF_VIEW_TYPE: "`ThirdPersonCamera` expects `fieldOfViewRadians` as a number.",
  ASPECT_RATIO_TYPE: "`ThirdPersonCamera` expects `aspectRatio` as a number.",
  NEAR_TYPE: "`ThirdPersonCamera` expects `near` as a number.",
  FAR_TYPE: "`ThirdPersonCamera` expects `far` as a number.",
  FIELD_OF_VIEW_RANGE: "`ThirdPersonCamera` expects `0 < fieldOfViewRadians < Math.PI`.",
  ASPECT_RATIO_RANGE: "`ThirdPersonCamera` expects `aspectRatio` to be a positive number.",
  CLIPPING_PLANES: "`ThirdPersonCamera` expects `0 < near < far`.",
  MODE: "`ThirdPersonCamera` expects `mode` to be a valid value from `ThirdPersonCamera.Modes`.",
  SET_MODE: "`ThirdPersonCamera.setMode` expects a valid mode from `ThirdPersonCamera.Modes`.",
  SET_ASPECT_TYPE: "`ThirdPersonCamera.setAspectRatio` expects `aspectRatio` as a number.",
  SET_ASPECT_RANGE: "`ThirdPersonCamera.setAspectRatio` expects a positive number."
});

// core/scene/third-person-camera.js
var ThirdPersonCamera = class extends PersonCamera {
  /**
   * Creates a third-person perspective camera.
   *
   * @param {ThirdPersonCameraOptions} [options = {}] - Camera options.
   * @throws {TypeError}                              - If options are not a plain object or a numeric value is not finite.
   * @throws {RangeError}                             - If projection parameters or camera mode are invalid.
   */
  constructor(options = {}) {
    super(options, THIRD_PERSON_CAMERA_DEFAULTS);
  }
  /**
   * Validation messages for third-person camera parameters.
   *
   * @protected
   * @returns {Object} - Camera-specific validation messages.
   */
  static get validationMessages() {
    return THIRD_PERSON_CAMERA_ERRORS;
  }
  /**
   * Supported third-person camera modes.
   *
   * @returns {{ NORMAL: PersonCameraMode, BOBBING: PersonCameraMode }} - Supported mode values.
   */
  static get Modes() {
    return super.Modes;
  }
};

// core/constants/raycaster.js
var RAYCASTER_DEFAULTS = Object.freeze({
  RECURSIVE: true,
  FILTER: null,
  SORT: true
});
var RAYCASTER_OPTION_KEYS = Object.freeze({
  RECURSIVE: "recursive",
  FILTER: "filter",
  SORT: "sort"
});
var RAYCASTER_NDC = Object.freeze({
  NEAR: -1,
  FAR: MATH_COMMON_VALUES.UNIT,
  W: MATH_COMMON_VALUES.UNIT
});
var RAYCASTER_RAY = Object.freeze({
  MIN_PARAMETER: MATH_COMMON_VALUES.ZERO,
  MAX_PARAMETER: Number.POSITIVE_INFINITY,
  DIRECTION_EPSILON: 1e-8,
  INVERSE_NUMERATOR: MATH_COMMON_VALUES.UNIT
});
var RAYCASTER_AXES = Object.freeze([
  Object.freeze({ name: "x", index: MATH_VECTOR3_INDEXES.X }),
  Object.freeze({ name: "y", index: MATH_VECTOR3_INDEXES.Y }),
  Object.freeze({ name: "z", index: MATH_VECTOR3_INDEXES.Z })
]);
var RAYCASTER_MATRIX_INDEXES = Object.freeze({
  XX: MATH_VECTOR3_INDEXES.X,
  XY: MATH_LAYOUT.MATRIX_STRIDE + MATH_VECTOR3_INDEXES.X,
  XZ: MATH_LAYOUT.MATRIX_STRIDE * MATH_VECTOR3_INDEXES.Z + MATH_VECTOR3_INDEXES.X,
  XW: MATH_LAYOUT.MATRIX_STRIDE * MATH_LAYOUT.VECTOR3_ELEMENT_COUNT + MATH_VECTOR3_INDEXES.X,
  YX: MATH_VECTOR3_INDEXES.Y,
  YY: MATH_LAYOUT.MATRIX_STRIDE + MATH_VECTOR3_INDEXES.Y,
  YZ: MATH_LAYOUT.MATRIX_STRIDE * MATH_VECTOR3_INDEXES.Z + MATH_VECTOR3_INDEXES.Y,
  YW: MATH_LAYOUT.MATRIX_STRIDE * MATH_LAYOUT.VECTOR3_ELEMENT_COUNT + MATH_VECTOR3_INDEXES.Y,
  ZX: MATH_VECTOR3_INDEXES.Z,
  ZY: MATH_LAYOUT.MATRIX_STRIDE + MATH_VECTOR3_INDEXES.Z,
  ZZ: MATH_LAYOUT.MATRIX_STRIDE * MATH_VECTOR3_INDEXES.Z + MATH_VECTOR3_INDEXES.Z,
  ZW: MATH_LAYOUT.MATRIX_STRIDE * MATH_LAYOUT.VECTOR3_ELEMENT_COUNT + MATH_VECTOR3_INDEXES.Z,
  WX: MATH_LAYOUT.MATRIX_ROW_COUNT - MATH_COMMON_VALUES.UNIT,
  WY: MATH_LAYOUT.MATRIX_STRIDE + MATH_LAYOUT.MATRIX_ROW_COUNT - MATH_COMMON_VALUES.UNIT,
  WZ: MATH_LAYOUT.MATRIX_STRIDE * MATH_VECTOR3_INDEXES.Z + MATH_LAYOUT.MATRIX_ROW_COUNT - MATH_COMMON_VALUES.UNIT,
  WW: MATH_LAYOUT.MATRIX_4X4_ELEMENT_COUNT - MATH_COMMON_VALUES.UNIT
});
var RAYCASTER_ERRORS = Object.freeze({
  SCENE_TYPE: "`Raycaster.raycast` expects scene as a `Scene` instance.",
  CAMERA_TYPE: "`Raycaster.raycast` expects camera as a `Camera` instance.",
  MOUSE_NDC_TYPE: "`Raycaster.raycast` expects `mouseNdc` as an object with numeric x/y.",
  OPTIONS_TYPE: "`Raycaster.raycast` expects options as a plain object.",
  RECURSIVE_TYPE: "`Raycaster.raycast` option recursive must be a boolean.",
  FILTER_TYPE: "`Raycaster.raycast` option filter must be a function or null.",
  SORT_TYPE: "`Raycaster.raycast` option sort must be a boolean.",
  UNPROJECT_W_ZERO: "`Raycaster.raycast` failed to unproject, `W component` is zero."
});

// core/interaction/raycaster.js
var Raycaster = class _Raycaster {
  /**
   * Casts a ray through a point in normalized device coordinates.
   *
   * @param {Scene} scene                     - Scene to query.
   * @param {Camera} camera                   - Camera defining the ray.
   * @param {{x: number, y: number}} mouseNdc - Normalized device coordinates.
   * @param {RaycastOptions} [options]        - Raycast options.
   * @returns {Intersection[]}                - Bounding-box intersections.
   */
  raycast(scene, camera, mouseNdc, options = {}) {
    const { recursive, filter, sort } = _Raycaster.#validateArguments(scene, camera, mouseNdc, options);
    if (!Number.isFinite(mouseNdc.x) || !Number.isFinite(mouseNdc.y)) {
      return [];
    }
    scene.updateWorldMatrix({ parentWorldMatrix: null });
    const viewProjectionMatrix = Matrix4.multiply(camera.getProjectionMatrix(), camera.getViewMatrix());
    const inverseMatrix = Matrix4.invert(viewProjectionMatrix);
    const ray = _Raycaster.#createRay(inverseMatrix, mouseNdc.x, mouseNdc.y);
    const intersections = [];
    if (ray.direction.x === MATH_COMMON_VALUES.ZERO && ray.direction.y === MATH_COMMON_VALUES.ZERO && ray.direction.z === MATH_COMMON_VALUES.ZERO) {
      return [];
    }
    if (recursive) {
      scene.traverse((object) => _Raycaster.#collectIntersection(object, ray, filter, intersections));
    } else {
      for (const object of scene.children) {
        _Raycaster.#collectIntersection(object, ray, filter, intersections);
      }
    }
    if (sort) {
      intersections.sort((left, right) => left.distance - right.distance);
    }
    return intersections;
  }
  /**
   * Validates raycast input and resolves its default options.
   *
   * @param {Scene} scene            - Scene argument.
   * @param {Camera} camera          - Camera argument.
   * @param {Object} mouseNdc        - Mouse coordinates.
   * @param {RaycastOptions} options - Raycast options.
   * @returns {RaycastOptions}       - Validated option values.
   * @private
   */
  static #validateArguments(scene, camera, mouseNdc, options) {
    const errors = RAYCASTER_ERRORS;
    const types = ECMASCRIPT_TYPEOF_RESULTS;
    if (!(scene instanceof Scene)) {
      throw new TypeError(errors.SCENE_TYPE);
    }
    if (!(camera instanceof Camera)) {
      throw new TypeError(errors.CAMERA_TYPE);
    }
    if (mouseNdc === null || typeof mouseNdc !== types.OBJECT || Array.isArray(mouseNdc) || typeof mouseNdc.x !== types.NUMBER || typeof mouseNdc.y !== types.NUMBER) {
      throw new TypeError(errors.MOUSE_NDC_TYPE);
    }
    if (options === null || typeof options !== types.OBJECT || Array.isArray(options)) {
      throw new TypeError(errors.OPTIONS_TYPE);
    }
    const optionsPrototype = Object.getPrototypeOf(options);
    if (optionsPrototype !== Object.prototype && optionsPrototype !== null) {
      throw new TypeError(errors.OPTIONS_TYPE);
    }
    const defaults = RAYCASTER_DEFAULTS;
    const optionKeys = RAYCASTER_OPTION_KEYS;
    const recursive = optionKeys.RECURSIVE in options ? options[optionKeys.RECURSIVE] : defaults.RECURSIVE;
    const filter = optionKeys.FILTER in options ? options[optionKeys.FILTER] : defaults.FILTER;
    const sort = optionKeys.SORT in options ? options[optionKeys.SORT] : defaults.SORT;
    if (typeof recursive !== types.BOOLEAN) {
      throw new TypeError(errors.RECURSIVE_TYPE);
    }
    if (filter !== null && typeof filter !== types.FUNCTION) {
      throw new TypeError(errors.FILTER_TYPE);
    }
    if (typeof sort !== types.BOOLEAN) {
      throw new TypeError(errors.SORT_TYPE);
    }
    return { recursive, filter, sort };
  }
  /**
   * Collects an intersection if the object is an eligible mesh and its bounds are hit.
   *
   * @param {Object} object          - Scene graph node.
   * @param {Ray} ray                - Ray in world space.
   * @param {Function | null} filter - Optional mesh filter.
   * @param {Intersection[]} output  - Intersection results.
   * @returns {void}
   * @private
   */
  static #collectIntersection(object, ray, filter, output) {
    if (!(object instanceof Mesh) || object.isDisposed || filter && filter(object) === false) {
      return;
    }
    const geometry = object.geometry;
    const boundingBoxMin = geometry.getBoundingBoxMin();
    const boundingBoxMax = geometry.getBoundingBoxMax();
    const inverseWorldMatrix = Matrix4.invert(object.worldMatrix);
    const localOrigin = _Raycaster.#transformPoint(inverseWorldMatrix, ray.origin, RAYCASTER_NDC.W);
    const localDirection = _Raycaster.#transformPoint(inverseWorldMatrix, ray.direction, MATH_COMMON_VALUES.ZERO);
    const parameter = _Raycaster.#intersectRayAabb(
      localOrigin,
      localDirection,
      boundingBoxMin,
      boundingBoxMax
    );
    if (parameter === null) {
      return;
    }
    const localPoint = {
      x: localOrigin.x + localDirection.x * parameter,
      y: localOrigin.y + localDirection.y * parameter,
      z: localOrigin.z + localDirection.z * parameter
    };
    const worldPoint = _Raycaster.#transformPoint(object.worldMatrix, localPoint, RAYCASTER_NDC.W);
    output.push({
      object,
      distance: _Raycaster.#distanceBetween(ray.origin, worldPoint),
      point: worldPoint
    });
  }
  /**
   * Creates a world-space ray from the near and far clip planes.
   *
   * @param {Float32Array} inverseMatrix - Inverse view-projection matrix.
   * @param {number} ndcX                - Horizontal NDC coordinate.
   * @param {number} ndcY                - Vertical NDC coordinate.
   * @returns {Ray}                      - Ray with normalized direction.
   * @private
   */
  static #createRay(inverseMatrix, ndcX, ndcY) {
    const ndc = RAYCASTER_NDC;
    const nearPoint = _Raycaster.#unproject(inverseMatrix, ndcX, ndcY, ndc.NEAR);
    const farPoint = _Raycaster.#unproject(inverseMatrix, ndcX, ndcY, ndc.FAR);
    const direction = _Raycaster.#normalizeVector({
      x: farPoint.x - nearPoint.x,
      y: farPoint.y - nearPoint.y,
      z: farPoint.z - nearPoint.z
    });
    return { origin: nearPoint, direction };
  }
  /**
   * Converts clip-space coordinates into a world-space point.
   *
   * @param {Float32Array} matrix - Inverse view-projection matrix.
   * @param {number} ndcX         - Horizontal NDC coordinate.
   * @param {number} ndcY         - Vertical NDC coordinate.
   * @param {number} ndcZ         - Depth NDC coordinate.
   * @returns {RaycastPoint}      - Unprojected point.
   * @private
   */
  static #unproject(matrix, ndcX, ndcY, ndcZ) {
    const indexes = RAYCASTER_MATRIX_INDEXES;
    const clipW = RAYCASTER_NDC.W;
    const point = { x: ndcX, y: ndcY, z: ndcZ };
    const world = _Raycaster.#transformPoint(matrix, point, clipW);
    const worldW = matrix[indexes.WX] * ndcX + matrix[indexes.WY] * ndcY + matrix[indexes.WZ] * ndcZ + matrix[indexes.WW] * clipW;
    if (worldW === MATH_COMMON_VALUES.ZERO) {
      throw new Error(RAYCASTER_ERRORS.UNPROJECT_W_ZERO);
    }
    const inverseW = RAYCASTER_RAY.INVERSE_NUMERATOR / worldW;
    return {
      x: world.x * inverseW,
      y: world.y * inverseW,
      z: world.z * inverseW
    };
  }
  /**
   * Multiplies a point or direction by a column-major transformation matrix.
   *
   * @param {Float32Array} matrix - Transformation matrix.
   * @param {RaycastPoint} point  - Source point.
   * @param {number} w            - Homogeneous component.
   * @returns {RaycastPoint}      - Transformed point.
   * @private
   */
  static #transformPoint(matrix, point, w) {
    const indexes = RAYCASTER_MATRIX_INDEXES;
    return {
      x: matrix[indexes.XX] * point.x + matrix[indexes.XY] * point.y + matrix[indexes.XZ] * point.z + matrix[indexes.XW] * w,
      y: matrix[indexes.YX] * point.x + matrix[indexes.YY] * point.y + matrix[indexes.YZ] * point.z + matrix[indexes.YW] * w,
      z: matrix[indexes.ZX] * point.x + matrix[indexes.ZY] * point.y + matrix[indexes.ZZ] * point.z + matrix[indexes.ZW] * w
    };
  }
  /**
   * Returns a normalized direction, or zero for a degenerate ray.
   *
   * @param {RaycastPoint} vector - Direction vector.
   * @returns {RaycastPoint}      - Normalized vector.
   * @private
   */
  static #normalizeVector(vector) {
    const length = Math.sqrt(vector.x * vector.x + vector.y * vector.y + vector.z * vector.z);
    if (length === MATH_COMMON_VALUES.ZERO) {
      return {
        x: MATH_COMMON_VALUES.ZERO,
        y: MATH_COMMON_VALUES.ZERO,
        z: MATH_COMMON_VALUES.ZERO
      };
    }
    const inverseLength = RAYCASTER_RAY.INVERSE_NUMERATOR / length;
    return {
      x: vector.x * inverseLength,
      y: vector.y * inverseLength,
      z: vector.z * inverseLength
    };
  }
  /**
   * Intersects a local-space ray with a local axis-aligned bounding box.
   *
   * @param {RaycastPoint} origin    - Local ray origin.
   * @param {RaycastPoint} direction - Local ray direction.
   * @param {Float32Array} min       - Minimum bounds.
   * @param {Float32Array} max       - Maximum bounds.
   * @returns {number | null}        - Ray parameter or null when the bounds are missed.
   * @private
   */
  static #intersectRayAabb(origin, direction, min, max) {
    const ray = RAYCASTER_RAY;
    let entry = ray.MIN_PARAMETER;
    let exit = ray.MAX_PARAMETER;
    for (const axis of RAYCASTER_AXES) {
      const range = _Raycaster.#getAxisRange(
        origin[axis.name],
        direction[axis.name],
        min[axis.index],
        max[axis.index]
      );
      if (range === null) {
        return null;
      }
      entry = Math.max(entry, range.entry);
      exit = Math.min(exit, range.exit);
      if (entry > exit) {
        return null;
      }
    }
    return entry;
  }
  /**
   * Returns the entry and exit parameters for a single AABB slab.
   *
   * @param {number} origin                          - Ray origin on one axis.
   * @param {number} direction                       - Ray direction on that axis.
   * @param {number} min                             - Minimum bound.
   * @param {number} max                             - Maximum bound.
   * @returns {{entry: number, exit: number} | null} - Slab interval or null.
   * @private
   */
  static #getAxisRange(origin, direction, min, max) {
    const ray = RAYCASTER_RAY;
    if (Math.abs(direction) < ray.DIRECTION_EPSILON) {
      return origin < min || origin > max ? null : { entry: ray.MIN_PARAMETER, exit: ray.MAX_PARAMETER };
    }
    const inverseDirection = ray.INVERSE_NUMERATOR / direction;
    const first = (min - origin) * inverseDirection;
    const second = (max - origin) * inverseDirection;
    return first > second ? { entry: second, exit: first } : { entry: first, exit: second };
  }
  /**
   * Returns the world-space distance from the ray origin to the intersection.
   *
   * @param {RaycastPoint} from - Ray origin.
   * @param {RaycastPoint} to   - Intersection point.
   * @returns {number}          - Euclidean distance.
   * @private
   */
  static #distanceBetween(from, to) {
    const deltaX = to.x - from.x;
    const deltaY = to.y - from.y;
    const deltaZ = to.z - from.z;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
  }
};

// core/constants/vector3-math.js
var VECTOR3_MATH_LAYOUT = Object.freeze({
  COMPONENT_COUNT: MATH_LAYOUT.VECTOR3_ELEMENT_COUNT,
  X_INDEX: MATH_VECTOR3_INDEXES.X,
  Y_INDEX: MATH_VECTOR3_INDEXES.Y,
  Z_INDEX: MATH_VECTOR3_INDEXES.Z
});
var VECTOR3_MATH_VALUES = Object.freeze({
  ZERO: MATH_COMMON_VALUES.ZERO,
  ONE: MATH_COMMON_VALUES.UNIT
});
var VECTOR3_MATH_TOLERANCES = Object.freeze({
  DEFAULT_EPSILON: 1e-6,
  MIN_NORMALIZE_LENGTH: 1e-8
});

// core/math/vector3-math.js
var Vector3Math = class _Vector3Math {
  /**
   * Adds two vectors.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When any vector is invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static add(outputVector, firstVector, secondVector) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    const x = _Vector3Math.#getX(firstVector) + _Vector3Math.#getX(secondVector);
    const y = _Vector3Math.#getY(firstVector) + _Vector3Math.#getY(secondVector);
    const z = _Vector3Math.#getZ(firstVector) + _Vector3Math.#getZ(secondVector);
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Subtracts the second vector from the first vector.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When any vector is invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static sub(outputVector, firstVector, secondVector) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    const x = _Vector3Math.#getX(firstVector) - _Vector3Math.#getX(secondVector);
    const y = _Vector3Math.#getY(firstVector) - _Vector3Math.#getY(secondVector);
    const z = _Vector3Math.#getZ(firstVector) - _Vector3Math.#getZ(secondVector);
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Scales a vector by a scalar.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} inputVector  - Input vector.
   * @param {number} scalar                       - Scalar multiplier.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When vectors or scalar are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static scale(outputVector, inputVector, scalar) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(inputVector, "inputVector");
    if (!_Vector3Math.#isFiniteNumber(scalar)) {
      throw new TypeError("`Vector3Math.scale` expects `scalar` as a finite number.");
    }
    const x = _Vector3Math.#getX(inputVector) * scalar;
    const y = _Vector3Math.#getY(inputVector) * scalar;
    const z = _Vector3Math.#getZ(inputVector) * scalar;
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Computes vector length.
   *
   * @param {Vector3 | Float32Array} inputVector - Input vector.
   * @returns {number}                           - Euclidean vector length.
   * @throws {TypeError}                           When vector is invalid.
   * @throws {RangeError}                          When a `Float32Array` does not contain exactly three elements.
   */
  static length(inputVector) {
    _Vector3Math.#assertVector3Like(inputVector, "inputVector");
    const x = _Vector3Math.#getX(inputVector);
    const y = _Vector3Math.#getY(inputVector);
    const z = _Vector3Math.#getZ(inputVector);
    return Math.sqrt(x * x + y * y + z * z);
  }
  /**
   * Computes distance between two vectors.
   *
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @returns {number}                            - Euclidean distance between vectors.
   * @throws {TypeError}                            When vectors are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static distance(firstVector, secondVector) {
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    const deltaX = _Vector3Math.#getX(firstVector) - _Vector3Math.#getX(secondVector);
    const deltaY = _Vector3Math.#getY(firstVector) - _Vector3Math.#getY(secondVector);
    const deltaZ = _Vector3Math.#getZ(firstVector) - _Vector3Math.#getZ(secondVector);
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
  }
  /**
   * Normalizes a vector.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} inputVector  - Input vector.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When vectors are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static normalize(outputVector, inputVector) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(inputVector, "inputVector");
    const vectorLength = _Vector3Math.length(inputVector);
    if (vectorLength <= VECTOR3_MATH_TOLERANCES.MIN_NORMALIZE_LENGTH) {
      const zero = VECTOR3_MATH_VALUES.ZERO;
      return _Vector3Math.#write(outputVector, zero, zero, zero);
    }
    const inverseLength = VECTOR3_MATH_VALUES.ONE / vectorLength;
    return _Vector3Math.scale(outputVector, inputVector, inverseLength);
  }
  /**
   * Computes dot product.
   *
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @returns {number}                            - Dot product of the input vectors.
   * @throws {TypeError}                            When vectors are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static dot(firstVector, secondVector) {
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    return _Vector3Math.#getX(firstVector) * _Vector3Math.#getX(secondVector) + _Vector3Math.#getY(firstVector) * _Vector3Math.#getY(secondVector) + _Vector3Math.#getZ(firstVector) * _Vector3Math.#getZ(secondVector);
  }
  /**
   * Computes cross product.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When vectors are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static cross(outputVector, firstVector, secondVector) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    const firstX = _Vector3Math.#getX(firstVector);
    const firstY = _Vector3Math.#getY(firstVector);
    const firstZ = _Vector3Math.#getZ(firstVector);
    const secondX = _Vector3Math.#getX(secondVector);
    const secondY = _Vector3Math.#getY(secondVector);
    const secondZ = _Vector3Math.#getZ(secondVector);
    const x = firstY * secondZ - firstZ * secondY;
    const y = firstZ * secondX - firstX * secondZ;
    const z = firstX * secondY - firstY * secondX;
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Linearly interpolates between vectors.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} startVector  - Start vector.
   * @param {Vector3 | Float32Array} endVector    - End vector.
   * @param {number} interpolationFactor          - Interpolation factor in [0..1].
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When vectors or interpolation factor are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static lerp(outputVector, startVector, endVector, interpolationFactor) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(startVector, "startVector");
    _Vector3Math.#assertVector3Like(endVector, "endVector");
    if (!_Vector3Math.#isFiniteNumber(interpolationFactor)) {
      throw new TypeError("`Vector3Math.lerp` expects `interpolationFactor` as a finite number.");
    }
    const x = _Vector3Math.#getX(startVector) + (_Vector3Math.#getX(endVector) - _Vector3Math.#getX(startVector)) * interpolationFactor;
    const y = _Vector3Math.#getY(startVector) + (_Vector3Math.#getY(endVector) - _Vector3Math.#getY(startVector)) * interpolationFactor;
    const z = _Vector3Math.#getZ(startVector) + (_Vector3Math.#getZ(endVector) - _Vector3Math.#getZ(startVector)) * interpolationFactor;
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Clamps vector components to the [min..max] range.
   *
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {Vector3 | Float32Array} inputVector  - Input vector.
   * @param {number} min                          - Minimum component value.
   * @param {number} max                          - Maximum component value.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @throws {TypeError}                            When vectors or bounds are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static clamp(outputVector, inputVector, min, max) {
    _Vector3Math.#assertVector3Like(outputVector, "outputVector");
    _Vector3Math.#assertVector3Like(inputVector, "inputVector");
    if (!_Vector3Math.#isFiniteNumber(min) || !_Vector3Math.#isFiniteNumber(max)) {
      throw new TypeError("`Vector3Math.clamp` expects `min` and `max` as finite numbers.");
    }
    const x = Math.max(min, Math.min(max, _Vector3Math.#getX(inputVector)));
    const y = Math.max(min, Math.min(max, _Vector3Math.#getY(inputVector)));
    const z = Math.max(min, Math.min(max, _Vector3Math.#getZ(inputVector)));
    return _Vector3Math.#write(outputVector, x, y, z);
  }
  /**
   * Compares two vectors with a tolerance.
   *
   * @param {Vector3 | Float32Array} firstVector  - First vector.
   * @param {Vector3 | Float32Array} secondVector - Second vector.
   * @param {number} [epsilon = 1e-6]             - Tolerance.
   * @returns {boolean}                           - Whether the vectors are approximately equal.
   * @throws {TypeError}                            When vectors or epsilon are invalid.
   * @throws {RangeError}                           When a `Float32Array` does not contain exactly three elements.
   */
  static approxEquals(firstVector, secondVector, epsilon = VECTOR3_MATH_TOLERANCES.DEFAULT_EPSILON) {
    _Vector3Math.#assertVector3Like(firstVector, "firstVector");
    _Vector3Math.#assertVector3Like(secondVector, "secondVector");
    if (!_Vector3Math.#isFiniteNumber(epsilon)) {
      throw new TypeError("`Vector3Math.approxEquals` expects `epsilon` as a finite number.");
    }
    return Math.abs(_Vector3Math.#getX(firstVector) - _Vector3Math.#getX(secondVector)) <= epsilon && Math.abs(_Vector3Math.#getY(firstVector) - _Vector3Math.#getY(secondVector)) <= epsilon && Math.abs(_Vector3Math.#getZ(firstVector) - _Vector3Math.#getZ(secondVector)) <= epsilon;
  }
  /**
   * Checks that a scalar is a finite number.
   *
   * @param {unknown} value - Value to check.
   * @returns {boolean}     - Whether the value is a finite number.
   * @private
   */
  static #isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }
  /**
   * @param {Vector3 | Float32Array} vector - Vector to validate.
   * @param {string} argumentName           - Argument name for error message.
   * @private
   */
  static #assertVector3Like(vector, argumentName) {
    if (!(vector instanceof Vector3) && !(vector instanceof Float32Array)) {
      throw new TypeError(`\`Vector3Math\` expects \`${argumentName}\` as Vector3 or Float32Array.`);
    }
    if (vector instanceof Float32Array && vector.length !== VECTOR3_MATH_LAYOUT.COMPONENT_COUNT) {
      throw new RangeError("`Vector3Math` expects Float32Array(3) vectors.");
    }
  }
  /**
   * @param {Vector3 | Float32Array} vector - Input vector.
   * @returns {number}                      - X component of the vector.
   * @private
   */
  static #getX(vector) {
    return vector instanceof Vector3 ? vector.x : vector[VECTOR3_MATH_LAYOUT.X_INDEX];
  }
  /**
   * @param {Vector3 | Float32Array} vector - Input vector.
   * @returns {number}                      - Y component of the vector.
   * @private
   */
  static #getY(vector) {
    return vector instanceof Vector3 ? vector.y : vector[VECTOR3_MATH_LAYOUT.Y_INDEX];
  }
  /**
   * @param {Vector3 | Float32Array} vector - Input vector.
   * @returns {number}                      - Z component of the vector.
   * @private
   */
  static #getZ(vector) {
    return vector instanceof Vector3 ? vector.z : vector[VECTOR3_MATH_LAYOUT.Z_INDEX];
  }
  /**
   * @param {Vector3 | Float32Array} outputVector - Output vector.
   * @param {number} x                            - X component.
   * @param {number} y                            - Y component.
   * @param {number} z                            - Z component.
   * @returns {Vector3 | Float32Array}            - The supplied output vector.
   * @private
   */
  static #write(outputVector, x, y, z) {
    if (outputVector instanceof Vector3) {
      outputVector.set(x, y, z);
      return outputVector;
    }
    outputVector[VECTOR3_MATH_LAYOUT.X_INDEX] = x;
    outputVector[VECTOR3_MATH_LAYOUT.Y_INDEX] = y;
    outputVector[VECTOR3_MATH_LAYOUT.Z_INDEX] = z;
    return outputVector;
  }
};

// core/constants/curve3.js
var CURVE3_SAMPLING = Object.freeze({
  DEFAULT_SEGMENTS: 32,
  MIN_SEGMENTS: MATH_COMMON_VALUES.UNIT,
  START_INDEX: MATH_COMMON_VALUES.ZERO,
  INDEX_INCREMENT: MATH_COMMON_VALUES.UNIT,
  START_PARAMETER: MATH_COMMON_VALUES.ZERO,
  END_PARAMETER: MATH_COMMON_VALUES.UNIT
});

// core/math/curve3.js
var Curve3 = class _Curve3 {
  /**
   * Abstract curve base.
   *
   * @throws {Error} When instantiated directly.
   */
  constructor() {
    if (new.target === _Curve3) {
      throw new Error("`Curve3` is abstract and must be subclassed.");
    }
  }
  /* eslint-disable */
  /**
   * Computes a point on the curve at normalized parameter.
   *
   * @param {number} normalizedParameter - Parameter in [0..1].
   * @param {Vector3} [out]              - Optional output vector.
   * @returns {Vector3}
   * @throws {Error} When not implemented by subclass.
   */
  getPoint(normalizedParameter, out = new Vector3()) {
    throw new Error("`Curve3.getPoint` must be implemented in subclasses.");
  }
  /**
   * Computes a tangent on the curve at normalized parameter.
   *
   * @param {number} normalizedParameter - Parameter in [0..1].
   * @param {Vector3} [out]              - Optional output vector.
   * @returns {Vector3}
   * @throws {Error} When not implemented by subclass.
   */
  getTangent(normalizedParameter, out = new Vector3()) {
    throw new Error("`Curve3.getTangent` must be implemented in subclasses.");
  }
  /* eslint-enable */
  /**
   * Returns a point on the curve at normalized parameter.
   *
   * @param {number} normalizedParameter - Parameter in [0..1].
   * @param {Vector3} [out]              - Optional output vector.
   * @returns {Vector3}
   * @throws {Error} When not implemented by subclass.
   */
  getPointAt(normalizedParameter, out = new Vector3()) {
    return this.getPoint(normalizedParameter, out);
  }
  /**
   * Returns a tangent on the curve at normalized parameter.
   *
   * @param {number} normalizedParameter - Parameter in [0..1].
   * @param {Vector3} [out]              - Optional output vector.
   * @returns {Vector3}
   * @throws {Error} When not implemented by subclass.
   */
  getTangentAt(normalizedParameter, out = new Vector3()) {
    return this.getTangent(normalizedParameter, out);
  }
  /**
   * Samples the curve into the polyline.
   *
   * @param {number} [segments = 32] - Sample segment count.
   * @returns {Vector3[]}
   * @throws {TypeError}  When segments is not a finite number.
   * @throws {RangeError} When segments is not an `integer >= 1`.
   */
  getPoints(segments = CURVE3_SAMPLING.DEFAULT_SEGMENTS) {
    if (typeof segments !== "number" || !Number.isFinite(segments)) {
      throw new TypeError("`Curve3.getPoints` expects `segments` as a finite number.");
    }
    if (!Number.isInteger(segments) || segments < CURVE3_SAMPLING.MIN_SEGMENTS) {
      throw new RangeError("Curve3.getPoints: `segments` must be a positive integer.");
    }
    const points = [];
    for (let index = CURVE3_SAMPLING.START_INDEX; index <= segments; index += CURVE3_SAMPLING.INDEX_INCREMENT) {
      const sampleParameter = CURVE3_SAMPLING.START_PARAMETER + (CURVE3_SAMPLING.END_PARAMETER - CURVE3_SAMPLING.START_PARAMETER) * (index / segments);
      points.push(this.getPoint(sampleParameter, new Vector3()));
    }
    return points;
  }
};

// core/constants/catmull-rom-curve3.js
var CATMULL_ROM_DEFAULTS = Object.freeze({
  MIN_CONTROL_POINTS: 2,
  CLOSED: false
});
var CATMULL_ROM_VALUES = Object.freeze({
  ZERO: MATH_COMMON_VALUES.ZERO,
  ONE: MATH_COMMON_VALUES.UNIT,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
  TENSION: 0.5
});
var CATMULL_ROM_TANGENT = Object.freeze({ EPSILON: 1e-8 });

// core/math/catmull-rom-curve3.js
var CatmullRomCurve3 = class _CatmullRomCurve3 extends Curve3 {
  /**
   * Control points used to build the curve.
   *
   * @type {Vector3[]}
   * @private
   */
  #points;
  /**
   * Whether the curve is closed (wraps around to the first point).
   *
   * @type {boolean}
   * @private
   */
  #closed;
  /**
   * Reusable segment data, avoiding allocations during animation updates.
   *
   * @type {CatmullRomSegment}
   * @private
   */
  #segment;
  /**
   * @param {Vector3[]} points               - Control points.
   * @param {Object} [options]               - Optional options.
   * @param {boolean} [options.closed=false] - Whether the curve is closed.
   * @throws {TypeError}                       When inputs are invalid.
   * @throws {RangeError}                      When points are insufficient.
   */
  constructor(points, options = {}) {
    super();
    if (!Array.isArray(points)) {
      throw new TypeError("`CatmullRomCurve3` expects `points` as an array of `Vector3`.");
    }
    if (points.length < CATMULL_ROM_DEFAULTS.MIN_CONTROL_POINTS) {
      throw new RangeError("`CatmullRomCurve3` expects at least two control points.");
    }
    for (const point of points) {
      if (!(point instanceof Vector3)) {
        throw new TypeError("`CatmullRomCurve3` expects all points to be `Vector3` instances.");
      }
    }
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("`CatmullRomCurve3` expects options as a plain object.");
    }
    const { closed = CATMULL_ROM_DEFAULTS.CLOSED } = options;
    if (typeof closed !== "boolean") {
      throw new TypeError("`CatmullRomCurve3` option `closed` must be a boolean.");
    }
    this.#points = points.slice();
    this.#closed = closed;
    this.#segment = {
      previous: this.#points[CATMULL_ROM_VALUES.ZERO],
      start: this.#points[CATMULL_ROM_VALUES.ZERO],
      end: this.#points[CATMULL_ROM_VALUES.ZERO],
      next: this.#points[CATMULL_ROM_VALUES.ZERO],
      parameter: CATMULL_ROM_VALUES.ZERO
    };
  }
  /**
   * @returns {Vector3[]} - Control points defining the curve.
   */
  get points() {
    return this.#points;
  }
  /**
   * @returns {boolean} - Whether the curve is closed.
   */
  get closed() {
    return this.#closed;
  }
  /**
   * Returns an interpolated point on the curve.
   *
   * @param {number} curveParameter - Parameter in [0..1].
   * @param {Vector3} [out]         - Optional output vector.
   * @returns {Vector3}             - Interpolated point written to `out`.
   * @throws {TypeError}              When inputs are invalid.
   */
  getPoint(curveParameter, out = new Vector3()) {
    if (typeof curveParameter !== "number" || !Number.isFinite(curveParameter)) {
      throw new TypeError("`CatmullRomCurve3.getPoint` expects `curveParameter` as a finite number.");
    }
    if (!(out instanceof Vector3)) {
      throw new TypeError("`CatmullRomCurve3.getPoint` expects `out` as a Vector3.");
    }
    const { previous, start, end, next, parameter } = this.#resolveSegment(curveParameter);
    const x = _CatmullRomCurve3.#interpolateCoordinate(previous.x, start.x, end.x, next.x, parameter);
    const y = _CatmullRomCurve3.#interpolateCoordinate(previous.y, start.y, end.y, next.y, parameter);
    const z = _CatmullRomCurve3.#interpolateCoordinate(previous.z, start.z, end.z, next.z, parameter);
    return out.set(x, y, z);
  }
  /**
   * Returns a normalized tangent direction at the given curve parameter.
   *
   * @param {number} curveParameter - Parameter in [0..1].
   * @param {Vector3} [out]         - Optional output vector.
   * @returns {Vector3}             - Normalized tangent written to `out`, or a zero vector for a degenerate tangent.
   * @throws {TypeError}              When inputs are invalid.
   */
  getTangent(curveParameter, out = new Vector3()) {
    if (typeof curveParameter !== "number" || !Number.isFinite(curveParameter)) {
      throw new TypeError("`CatmullRomCurve3.getTangent` expects `curveParameter` as a finite number.");
    }
    if (!(out instanceof Vector3)) {
      throw new TypeError("`CatmullRomCurve3.getTangent` expects `out` as a Vector3.");
    }
    const { previous, start, end, next, parameter } = this.#resolveSegment(curveParameter);
    const x = _CatmullRomCurve3.#calculateTangentCoordinate(previous.x, start.x, end.x, next.x, parameter);
    const y = _CatmullRomCurve3.#calculateTangentCoordinate(previous.y, start.y, end.y, next.y, parameter);
    const z = _CatmullRomCurve3.#calculateTangentCoordinate(previous.z, start.z, end.z, next.z, parameter);
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length <= CATMULL_ROM_TANGENT.EPSILON) {
      return out.set(
        CATMULL_ROM_VALUES.ZERO,
        CATMULL_ROM_VALUES.ZERO,
        CATMULL_ROM_VALUES.ZERO
      );
    }
    return out.set(x / length, y / length, z / length);
  }
  /**
   * Resolves the segment and reuses its four control point references.
   *
   * @param {number} curveParameter - Finite curve parameter.
   * @returns {CatmullRomSegment}   - Resolved segment data.
   * @private
   */
  #resolveSegment(curveParameter) {
    const clampedCurveParameter = _CatmullRomCurve3.#clampCurveParameter(curveParameter);
    const segmentCount = this.#closed ? this.#points.length : this.#points.length - CATMULL_ROM_VALUES.ONE;
    const scaledCurveParameter = clampedCurveParameter * segmentCount;
    const segmentIndex = Math.min(Math.floor(scaledCurveParameter), segmentCount - CATMULL_ROM_VALUES.ONE);
    const parameter = scaledCurveParameter - segmentIndex;
    const segment = this.#segment;
    segment.previous = this.#getPointForSegment(segmentIndex - CATMULL_ROM_VALUES.ONE);
    segment.start = this.#getPointForSegment(segmentIndex);
    segment.end = this.#getPointForSegment(segmentIndex + CATMULL_ROM_VALUES.ONE);
    segment.next = this.#getPointForSegment(segmentIndex + CATMULL_ROM_VALUES.TWO);
    segment.parameter = parameter;
    return segment;
  }
  /**
   * Interpolates one coordinate using the Catmull-Rom polynomial.
   *
   * @param {number} previous  - Previous control point coordinate.
   * @param {number} start     - Segment start coordinate.
   * @param {number} end       - Segment end coordinate.
   * @param {number} next      - Next control point coordinate.
   * @param {number} parameter - Local segment parameter.
   * @returns {number}         - Interpolated coordinate value.
   * @private
   */
  static #interpolateCoordinate(previous, start, end, next, parameter) {
    const polynomial = CATMULL_ROM_VALUES;
    const squared = parameter * parameter;
    const cubed = squared * parameter;
    return polynomial.TENSION * (polynomial.TWO * start + (-previous + end) * parameter + (polynomial.TWO * previous - polynomial.FIVE * start + polynomial.FOUR * end - next) * squared + (-previous + polynomial.THREE * start - polynomial.THREE * end + next) * cubed);
  }
  /**
   * Evaluates the derivative of one Catmull-Rom coordinate.
   *
   * @param {number} previous  - Previous control point coordinate.
   * @param {number} start     - Segment start coordinate.
   * @param {number} end       - Segment end coordinate.
   * @param {number} next      - Next control point coordinate.
   * @param {number} parameter - Local segment parameter.
   * @returns {number}         - Unnormalized tangent coordinate.
   * @private
   */
  static #calculateTangentCoordinate(previous, start, end, next, parameter) {
    const polynomial = CATMULL_ROM_VALUES;
    const squared = parameter * parameter;
    return polynomial.TENSION * (-previous + end + polynomial.TWO * (polynomial.TWO * previous - polynomial.FIVE * start + polynomial.FOUR * end - next) * parameter + polynomial.THREE * (-previous + polynomial.THREE * start - polynomial.THREE * end + next) * squared);
  }
  /**
   * Resolves a control point index for open or closed curves.
   *
   * @param {number} index - Control point index.
   * @returns {Vector3}    - Control point at the clamped or wrapped index.
   * @private
   */
  #getPointForSegment(index) {
    const pointCount = this.#points.length;
    if (this.#closed) {
      const wrappedIndex = (index % pointCount + pointCount) % pointCount;
      return this.#points[wrappedIndex];
    }
    if (index < CATMULL_ROM_VALUES.ZERO) {
      return this.#points[CATMULL_ROM_VALUES.ZERO];
    }
    if (index >= pointCount) {
      return this.#points[pointCount - CATMULL_ROM_VALUES.ONE];
    }
    return this.#points[index];
  }
  /**
   * Clamps a curve parameter to the valid interval.
   *
   * @param {number} curveParameter - Curve parameter.
   * @returns {number}              - Parameter clamped to [0..1].
   * @private
   */
  static #clampCurveParameter(curveParameter) {
    if (curveParameter <= CATMULL_ROM_VALUES.ZERO) {
      return CATMULL_ROM_VALUES.ZERO;
    }
    if (curveParameter >= CATMULL_ROM_VALUES.ONE) {
      return CATMULL_ROM_VALUES.ONE;
    }
    return curveParameter;
  }
};

// core/constants/path3d.js
var PATH3D_DEFAULTS = Object.freeze({
  MIN_POINTS: 2,
  LOOP: false
});
var PATH3D_SEGMENTS = Object.freeze({
  START_INDEX: MATH_COMMON_VALUES.ZERO,
  INDEX_INCREMENT: MATH_COMMON_VALUES.UNIT
});
var PATH3D_TANGENT = Object.freeze({ EPSILON: 1e-8 });

// core/math/path3d.js
var Path3D = class _Path3D {
  /**
   * Internal copy of path points, used for sampling and interpolation.
   *
   * @type {Vector3[]}
   * @private
   */
  #points;
  /**
   * Cached per-segment lengths (distance between consecutive points).
   *
   * @type {Float32Array}
   * @private
   */
  #segmentLengths;
  /**
   * Cached cumulative segment lengths where index stores the length up to point.
   *
   * @type {Float32Array}
   * @private
   */
  #cumulativeLengths;
  /**
   * Total path length (sum of all segment lengths).
   *
   * @type {number}
   * @private
   */
  #totalLength;
  /**
   * Whether the path is looped (wraps from the last point back to the first).
   *
   * @type {boolean}
   * @private
   */
  #loop;
  /**
   * Reusable segment data, avoiding allocations during animation updates.
   *
   * @type {Path3DSegment}
   * @private
   */
  #segment;
  /**
   * @param {Vector3[]} points             - Path points.
   * @param {Object} [options]             - Optional options.
   * @param {boolean} [options.loop=false] - Whether the path is looped.
   * @throws {TypeError}                     When inputs are invalid.
   * @throws {RangeError}                    When points are insufficient.
   */
  constructor(points, options = {}) {
    if (!Array.isArray(points)) {
      throw new TypeError("`Path3D` expects `points` as an array of `Vector3`.");
    }
    if (points.length < PATH3D_DEFAULTS.MIN_POINTS) {
      throw new RangeError("`Path3D` expects at least two points.");
    }
    for (const point of points) {
      if (!(point instanceof Vector3)) {
        throw new TypeError("`Path3D` expects all points to be `Vector3` instances.");
      }
    }
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("`Path3D` expects options as a plain object.");
    }
    const { loop = PATH3D_DEFAULTS.LOOP } = options;
    if (typeof loop !== "boolean") {
      throw new TypeError("`Path3D` option `loop` must be a boolean.");
    }
    this.#points = points.slice();
    this.#loop = loop;
    this.#segmentLengths = new Float32Array(this.#getSegmentCount());
    this.#cumulativeLengths = new Float32Array(this.#segmentLengths.length + MATH_COMMON_VALUES.UNIT);
    this.#totalLength = MATH_COMMON_VALUES.ZERO;
    this.#segment = {
      start: this.#points[MATH_COMMON_VALUES.ZERO],
      end: this.#points[MATH_COMMON_VALUES.UNIT],
      parameter: MATH_COMMON_VALUES.ZERO
    };
    this.#recalculateLengths();
  }
  /**
   * @returns {Vector3[]} - Control point references used by the path.
   */
  get points() {
    return this.#points;
  }
  /**
   * @returns {boolean} - Whether the path connects its last point to the first.
   */
  get loop() {
    return this.#loop;
  }
  /**
   * @returns {number} - Cached total length of the path.
   */
  get totalLength() {
    return this.#totalLength;
  }
  /**
   * Returns an interpolated point at a normalized distance along the path.
   *
   * @param {number} pathParameter - Normalized path parameter in [0..1].
   * @param {Vector3} [out]        - Optional output vector.
   * @returns {Vector3}            - Interpolated point written to `out`.
   * @throws {TypeError}             When inputs are invalid.
   */
  getPointAt(pathParameter, out = new Vector3()) {
    if (typeof pathParameter !== "number" || !Number.isFinite(pathParameter)) {
      throw new TypeError("`Path3D.getPointAt` expects `pathParameter` as a finite number.");
    }
    if (!(out instanceof Vector3)) {
      throw new TypeError("`Path3D.getPointAt` expects `out` as a `Vector3`.");
    }
    if (this.#totalLength <= MATH_COMMON_VALUES.ZERO) {
      return out.copyFrom(this.#points[MATH_COMMON_VALUES.ZERO]);
    }
    const { start, end, parameter } = this.#resolveSegment(pathParameter);
    const x = start.x + (end.x - start.x) * parameter;
    const y = start.y + (end.y - start.y) * parameter;
    const z = start.z + (end.z - start.z) * parameter;
    return out.set(x, y, z);
  }
  /**
   * Returns a normalized tangent at a normalized distance along the path.
   *
   * @param {number} pathParameter - Normalized path parameter in [0..1].
   * @param {Vector3} [out]        - Optional output vector.
   * @returns {Vector3}            - Normalized tangent written to `out`, or zero for a degenerate segment.
   * @throws {TypeError}             When inputs are invalid.
   */
  getTangentAt(pathParameter, out = new Vector3()) {
    if (typeof pathParameter !== "number" || !Number.isFinite(pathParameter)) {
      throw new TypeError("`Path3D.getTangentAt` expects `pathParameter` as a finite number.");
    }
    if (!(out instanceof Vector3)) {
      throw new TypeError("`Path3D.getTangentAt` expects `out` as a `Vector3`.");
    }
    const { start, end } = this.#resolveSegment(pathParameter);
    const deltaX = end.x - start.x;
    const deltaY = end.y - start.y;
    const deltaZ = end.z - start.z;
    const length = Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
    if (length <= PATH3D_TANGENT.EPSILON) {
      return out.set(MATH_COMMON_VALUES.ZERO, MATH_COMMON_VALUES.ZERO, MATH_COMMON_VALUES.ZERO);
    }
    return out.set(deltaX / length, deltaY / length, deltaZ / length);
  }
  /**
   * Resolves the segment at the normalized path parameter.
   *
   * @param {number} pathParameter - Finite path parameter.
   * @returns {Path3DSegment}      - Reused segment data with local interpolation parameter.
   * @private
   */
  #resolveSegment(pathParameter) {
    const normalizedParameter = this.#normalizePathParameter(pathParameter);
    const targetLength = normalizedParameter * this.#totalLength;
    const segmentIndex = this.#findSegmentAtLength(targetLength);
    const segmentLength = this.#segmentLengths[segmentIndex];
    const cumulativeLength = this.#cumulativeLengths[segmentIndex];
    const segmentParameter = segmentLength <= MATH_COMMON_VALUES.ZERO ? MATH_COMMON_VALUES.ZERO : (targetLength - cumulativeLength) / segmentLength;
    const segment = this.#segment;
    segment.start = this.#points[segmentIndex];
    segment.end = this.#getNextPoint(segmentIndex);
    segment.parameter = segmentParameter;
    return segment;
  }
  /**
   * @returns {number} - Number of segments in the path.
   * @private
   */
  #getSegmentCount() {
    return this.#loop ? this.#points.length : this.#points.length - MATH_COMMON_VALUES.UNIT;
  }
  /**
   * Resolves the segment containing the specified cumulative length.
   *
   * @param {number} length - Target distance along the path.
   * @returns {number}      - Index of the containing segment.
   * @private
   */
  #findSegmentAtLength(length) {
    const segmentCount = this.#segmentLengths.length;
    for (let index = PATH3D_SEGMENTS.START_INDEX; index < segmentCount; index += PATH3D_SEGMENTS.INDEX_INCREMENT) {
      const segmentLength = this.#segmentLengths[index];
      const cumulativeLength = this.#cumulativeLengths[index];
      if (length <= cumulativeLength + segmentLength) {
        return index;
      }
    }
    return segmentCount - MATH_COMMON_VALUES.UNIT;
  }
  /**
   * Returns the next control point, wrapping for closed paths.
   *
   * @param {number} index - Segment start index.
   * @returns {Vector3}    - Next point for the selected segment.
   * @private
   */
  #getNextPoint(index) {
    if (this.#loop) {
      const nextIndex = (index + MATH_COMMON_VALUES.UNIT) % this.#points.length;
      return this.#points[nextIndex];
    }
    return this.#points[Math.min(index + MATH_COMMON_VALUES.UNIT, this.#points.length - MATH_COMMON_VALUES.UNIT)];
  }
  /**
   * Clamps or wraps the normalized path parameter.
   *
   * @param {number} pathParameter - Finite path parameter.
   * @returns {number}             - Normalized parameter in [0..1].
   * @private
   */
  #normalizePathParameter(pathParameter) {
    if (this.#loop) {
      return pathParameter - Math.floor(pathParameter);
    }
    if (pathParameter <= MATH_COMMON_VALUES.ZERO) {
      return MATH_COMMON_VALUES.ZERO;
    }
    if (pathParameter >= MATH_COMMON_VALUES.UNIT) {
      return MATH_COMMON_VALUES.UNIT;
    }
    return pathParameter;
  }
  /**
   * Rebuilds the cached segment lengths and total path length.
   *
   * @returns {void}
   * @private
   */
  #recalculateLengths() {
    const segmentCount = this.#segmentLengths.length;
    let cumulativeLength = MATH_COMMON_VALUES.ZERO;
    this.#cumulativeLengths[MATH_COMMON_VALUES.ZERO] = cumulativeLength;
    for (let index = PATH3D_SEGMENTS.START_INDEX; index < segmentCount; index += PATH3D_SEGMENTS.INDEX_INCREMENT) {
      const pointA = this.#points[index];
      const pointB = this.#getNextPoint(index);
      const length = _Path3D.#distance(pointA, pointB);
      this.#segmentLengths[index] = length;
      cumulativeLength += length;
      this.#cumulativeLengths[index + MATH_COMMON_VALUES.UNIT] = cumulativeLength;
    }
    this.#totalLength = cumulativeLength;
  }
  /**
   * Computes the Euclidean distance without extra vector allocations.
   *
   * @param {Vector3} pointA - First point.
   * @param {Vector3} pointB - Second point.
   * @returns {number}       - Distance between the points.
   * @private
   */
  static #distance(pointA, pointB) {
    const deltaX = pointB.x - pointA.x;
    const deltaY = pointB.y - pointA.y;
    const deltaZ = pointB.z - pointA.z;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
  }
};

// core/constants/plane-geometry.js
var PLANE_DEFAULTS = Object.freeze({
  WIDTH: 1,
  HEIGHT: 1,
  SEGMENT_COUNT: 1
});
var PLANE_LIMITS = Object.freeze({ MIN_SEGMENT_COUNT: 1 });
var PLANE_LAYOUT = Object.freeze({ Z_POSITION: 0 });
var PLANE_NORMALS = Object.freeze({
  X: 0,
  Y: 0,
  Z: 1
});

// core/geometry/plane-geometry.js
var PlaneGeometry = class _PlaneGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `PlaneGeometryOptions` object.
   *
   * @param {PlaneGeometryOptions} options     - Options object.
   * @returns {Required<PlaneGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("PlaneGeometry expects options as an object.");
    }
    const {
      width = PLANE_DEFAULTS.WIDTH,
      height = PLANE_DEFAULTS.HEIGHT,
      widthSegments = PLANE_DEFAULTS.SEGMENT_COUNT,
      heightSegments = PLANE_DEFAULTS.SEGMENT_COUNT,
      colors = DEFAULT_VERTEX_COLOR
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("PlaneGeometry expects width/height as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      throw new RangeError("PlaneGeometry expects finite width/height.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("PlaneGeometry expects colors as a Float32Array.");
    }
    return {
      width,
      height,
      widthSegments: GeometryUtils.normalizeSegmentCount(widthSegments, "widthSegments", PLANE_LIMITS.MIN_SEGMENT_COUNT, "PlaneGeometry"),
      heightSegments: GeometryUtils.normalizeSegmentCount(heightSegments, "heightSegments", PLANE_LIMITS.MIN_SEGMENT_COUNT, "PlaneGeometry"),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {PlaneGeometryOptions} [options] - Geometry options.
   * @returns {PlaneGeometryData}            - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const normalized = _PlaneGeometry.#normalizeOptions(options);
    const widthSegments = normalized.widthSegments;
    const heightSegments = normalized.heightSegments;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const heightVertexCount = heightSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const vertexCount = widthVertexCount * heightVertexCount;
    const positions = new Float32Array(vertexCount * positionComponentCount);
    const normals = new Float32Array(vertexCount * positionComponentCount);
    const uvs = new Float32Array(vertexCount * uvComponentCount);
    _PlaneGeometry.#writeVertices(positions, normals, uvs, normalized);
    const solidTriangleIndices = [];
    GeometryUtils.appendGridTriangleIndices(solidTriangleIndices, widthSegments, heightSegments);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, solidTriangleIndices);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, normalized.colors);
    return {
      positions,
      normals,
      uvs,
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Writes the grid positions, normals and texture coordinates.
   *
   * @param {Float32Array} positions                    - Output positions.
   * @param {Float32Array} normals                      - Output normals.
   * @param {Float32Array} uvs                          - Output texture coordinates.
   * @param {Required<PlaneGeometryOptions>} normalized - Normalized geometry options.
   * @private
   */
  static #writeVertices(positions, normals, uvs, normalized) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const centerOffset = GEOMETRY_GRID.CENTER_OFFSET;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const widthSegments = normalized.widthSegments;
    const heightSegments = normalized.heightSegments;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const heightVertexCount = heightSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    let vertexIndex = MATH_COMMON_VALUES.ZERO;
    for (let rowIndex = MATH_COMMON_VALUES.ZERO; rowIndex < heightVertexCount; rowIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = rowIndex / heightSegments;
      const positionY = (vNormalized - centerOffset) * normalized.height;
      for (let columnIndex = MATH_COMMON_VALUES.ZERO; columnIndex < widthVertexCount; columnIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = columnIndex / widthSegments;
        const positionX = (uNormalized - centerOffset) * normalized.width;
        const positionBaseOffset = vertexIndex * positionComponentCount;
        positions[positionBaseOffset + xComponentIndex] = positionX;
        positions[positionBaseOffset + yComponentIndex] = positionY;
        positions[positionBaseOffset + zComponentIndex] = PLANE_LAYOUT.Z_POSITION;
        normals[positionBaseOffset + xComponentIndex] = PLANE_NORMALS.X;
        normals[positionBaseOffset + yComponentIndex] = PLANE_NORMALS.Y;
        normals[positionBaseOffset + zComponentIndex] = PLANE_NORMALS.Z;
        const uvBaseOffset = vertexIndex * uvComponentCount;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.U] = uNormalized;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.V] = GEOMETRY_UV.V_FLIP_BASE - vNormalized;
        vertexIndex += MATH_COMMON_VALUES.UNIT;
      }
    }
  }
};

// core/constants/sphere-geometry.js
var SPHERE_DEFAULTS = Object.freeze({
  WIDTH: 1,
  HEIGHT: 1,
  DEPTH: 1,
  WIDTH_SEGMENTS: 24,
  HEIGHT_SEGMENTS: 16
});
var SPHERE_LIMITS = Object.freeze({
  MIN_WIDTH_SEGMENT_COUNT: 3,
  MIN_HEIGHT_SEGMENT_COUNT: 2
});

// core/geometry/sphere-geometry.js
var SphereGeometry = class _SphereGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `SphereGeometryOptions` object.
   *
   * @param {SphereGeometryOptions} options     - Options object.
   * @returns {Required<SphereGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("SphereGeometry expects options as an object.");
    }
    const {
      width = SPHERE_DEFAULTS.WIDTH,
      height = SPHERE_DEFAULTS.HEIGHT,
      depth = SPHERE_DEFAULTS.DEPTH,
      widthSegments = SPHERE_DEFAULTS.WIDTH_SEGMENTS,
      heightSegments = SPHERE_DEFAULTS.HEIGHT_SEGMENTS,
      colors = DEFAULT_VERTEX_COLOR
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof depth !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("SphereGeometry expects width, height or depth as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(depth)) {
      throw new RangeError("SphereGeometry expects finite width, height or depth.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("SphereGeometry expects colors as a Float32Array.");
    }
    return {
      width,
      height,
      depth,
      widthSegments: GeometryUtils.normalizeSegmentCount(widthSegments, "widthSegments", SPHERE_LIMITS.MIN_WIDTH_SEGMENT_COUNT, "SphereGeometry"),
      heightSegments: GeometryUtils.normalizeSegmentCount(heightSegments, "heightSegments", SPHERE_LIMITS.MIN_HEIGHT_SEGMENT_COUNT, "SphereGeometry"),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {SphereGeometryOptions} [options] - Geometry options.
   * @returns {SphereGeometryData}            - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const normalized = _SphereGeometry.#normalizeOptions(options);
    const widthSegments = normalized.widthSegments;
    const heightSegments = normalized.heightSegments;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const heightVertexCount = heightSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const vertexCount = widthVertexCount * heightVertexCount;
    const positions = new Float32Array(vertexCount * positionComponentCount);
    const normals = new Float32Array(vertexCount * positionComponentCount);
    const uvs = new Float32Array(vertexCount * uvComponentCount);
    _SphereGeometry.#writeVertices(positions, normals, uvs, normalized);
    const solidTriangleIndices = [];
    GeometryUtils.appendGridTriangleIndices(solidTriangleIndices, widthSegments, heightSegments);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, solidTriangleIndices);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, normalized.colors);
    return {
      positions,
      normals,
      uvs,
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Computes inverse vector length `(1 / sqrt(x ^ 2 + y ^ 2 + z ^ 2))`.
   * Returns 0 when the input vector is zero-length.
   *
   * @param {number} x - X component.
   * @param {number} y - Y component.
   * @param {number} z - Z component.
   * @returns {number} - Inverse length.
   * @private
   */
  static #inverseLength(x, y, z) {
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length === MATH_COMMON_VALUES.ZERO) {
      return MATH_COMMON_VALUES.ZERO;
    }
    return MATH_COMMON_VALUES.UNIT / length;
  }
  /**
   * Writes the grid positions, normals and texture coordinates.
   *
   * @param {Float32Array} positions                     - Output positions.
   * @param {Float32Array} normals                       - Output normals.
   * @param {Float32Array} uvs                           - Output texture coordinates.
   * @param {Required<SphereGeometryOptions>} normalized - Normalized geometry options.
   * @private
   */
  static #writeVertices(positions, normals, uvs, normalized) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const radiusX = normalized.width / GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const radiusY = normalized.height / GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const radiusZ = normalized.depth / GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const widthSegments = normalized.widthSegments;
    const heightSegments = normalized.heightSegments;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const heightVertexCount = heightSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    let vertexIndex = MATH_COMMON_VALUES.ZERO;
    for (let latitudeIndex = MATH_COMMON_VALUES.ZERO; latitudeIndex < heightVertexCount; latitudeIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = latitudeIndex / heightSegments;
      const phiRadians = vNormalized * Math.PI;
      const sinPhi = Math.sin(phiRadians);
      const cosPhi = Math.cos(phiRadians);
      for (let longitudeIndex = MATH_COMMON_VALUES.ZERO; longitudeIndex < widthVertexCount; longitudeIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = longitudeIndex / widthSegments;
        const thetaRadians = uNormalized * GEOMETRY_ANGLES.FULL_TURN;
        const sinTheta = Math.sin(thetaRadians);
        const cosTheta = Math.cos(thetaRadians);
        const positionX = cosTheta * sinPhi * radiusX;
        const positionY = cosPhi * radiusY;
        const positionZ = sinTheta * sinPhi * radiusZ;
        const positionBaseOffset = vertexIndex * positionComponentCount;
        positions[positionBaseOffset + xComponentIndex] = positionX;
        positions[positionBaseOffset + yComponentIndex] = positionY;
        positions[positionBaseOffset + zComponentIndex] = positionZ;
        const normalX0 = radiusX !== MATH_COMMON_VALUES.ZERO ? positionX / (radiusX * radiusX) : MATH_COMMON_VALUES.ZERO;
        const normalY0 = radiusY !== MATH_COMMON_VALUES.ZERO ? positionY / (radiusY * radiusY) : MATH_COMMON_VALUES.ZERO;
        const normalZ0 = radiusZ !== MATH_COMMON_VALUES.ZERO ? positionZ / (radiusZ * radiusZ) : MATH_COMMON_VALUES.ZERO;
        const inverseNormalLength = _SphereGeometry.#inverseLength(normalX0, normalY0, normalZ0);
        normals[positionBaseOffset + xComponentIndex] = normalX0 * inverseNormalLength;
        normals[positionBaseOffset + yComponentIndex] = normalY0 * inverseNormalLength;
        normals[positionBaseOffset + zComponentIndex] = normalZ0 * inverseNormalLength;
        const uvBaseOffset = vertexIndex * uvComponentCount;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.U] = uNormalized;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.V] = GEOMETRY_UV.V_FLIP_BASE - vNormalized;
        vertexIndex += MATH_COMMON_VALUES.UNIT;
      }
    }
  }
};

// core/constants/torus-geometry.js
var TORUS_DEFAULTS = Object.freeze({
  MAJOR_DIAMETER: 1.5,
  TUBE_DIAMETER: 0.5,
  RADIAL_SEGMENTS: 16,
  TUBULAR_SEGMENTS: 32
});
var TORUS_LIMITS = Object.freeze({ MIN_SEGMENT_COUNT: 3 });

// core/geometry/torus-geometry.js
var TorusGeometry = class _TorusGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `TorusGeometryOptions` object.
   *
   * @param {TorusGeometryOptions} options     - Options object.
   * @returns {Required<TorusGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("TorusGeometry expects options as an object.");
    }
    const {
      width = TORUS_DEFAULTS.MAJOR_DIAMETER,
      height = TORUS_DEFAULTS.TUBE_DIAMETER,
      tubularSegments = TORUS_DEFAULTS.TUBULAR_SEGMENTS,
      radialSegments = TORUS_DEFAULTS.RADIAL_SEGMENTS,
      colors = DEFAULT_VERTEX_COLOR
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("TorusGeometry expects width/height as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      throw new RangeError("TorusGeometry expects finite width/height.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("TorusGeometry expects colors as a Float32Array.");
    }
    return {
      width,
      height,
      tubularSegments: GeometryUtils.normalizeSegmentCount(tubularSegments, "tubularSegments", TORUS_LIMITS.MIN_SEGMENT_COUNT, "TorusGeometry"),
      radialSegments: GeometryUtils.normalizeSegmentCount(radialSegments, "radialSegments", TORUS_LIMITS.MIN_SEGMENT_COUNT, "TorusGeometry"),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {TorusGeometryOptions} [options] - Geometry options.
   * @returns {TorusGeometryData}            - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const normalized = _TorusGeometry.#normalizeOptions(options);
    const tubularSegments = normalized.tubularSegments;
    const radialSegments = normalized.radialSegments;
    const tubularVertexCount = tubularSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const radialVertexCount = radialSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const vertexCount = tubularVertexCount * radialVertexCount;
    const positions = new Float32Array(vertexCount * positionComponentCount);
    const normals = new Float32Array(vertexCount * positionComponentCount);
    const uvs = new Float32Array(vertexCount * uvComponentCount);
    _TorusGeometry.#writeVertices(positions, normals, uvs, normalized);
    const indicesSolidList = [];
    GeometryUtils.appendGridTriangleIndices(indicesSolidList, tubularSegments, radialSegments);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, indicesSolidList);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, normalized.colors);
    return {
      positions,
      normals,
      uvs,
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Writes the grid positions, normals and texture coordinates.
   *
   * @param {Float32Array} positions                    - Output positions.
   * @param {Float32Array} normals                      - Output normals.
   * @param {Float32Array} uvs                          - Output texture coordinates.
   * @param {Required<TorusGeometryOptions>} normalized - Normalized geometry options.
   * @private
   */
  static #writeVertices(positions, normals, uvs, normalized) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const fullTurn = GEOMETRY_ANGLES.FULL_TURN;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const majorRadius = normalized.width / GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const tubeRadius = normalized.height / GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const tubularSegments = normalized.tubularSegments;
    const radialSegments = normalized.radialSegments;
    const tubularVertexCount = tubularSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const radialVertexCount = radialSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    let vertexIndex = MATH_COMMON_VALUES.ZERO;
    for (let radialIndex = MATH_COMMON_VALUES.ZERO; radialIndex < radialVertexCount; radialIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = radialIndex / radialSegments;
      const phi = vNormalized * fullTurn;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      for (let tubularIndex = MATH_COMMON_VALUES.ZERO; tubularIndex < tubularVertexCount; tubularIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = tubularIndex / tubularSegments;
        const theta = uNormalized * fullTurn;
        const cosTheta = Math.cos(theta);
        const sinTheta = Math.sin(theta);
        const ringRadius = majorRadius + tubeRadius * cosPhi;
        const positionX = ringRadius * cosTheta;
        const positionY = tubeRadius * sinPhi;
        const positionZ = ringRadius * sinTheta;
        const positionBase = vertexIndex * positionComponentCount;
        positions[positionBase + xComponentIndex] = positionX;
        positions[positionBase + yComponentIndex] = positionY;
        positions[positionBase + zComponentIndex] = positionZ;
        normals[positionBase + xComponentIndex] = cosTheta * cosPhi;
        normals[positionBase + yComponentIndex] = sinPhi;
        normals[positionBase + zComponentIndex] = sinTheta * cosPhi;
        const uvBase = vertexIndex * uvComponentCount;
        uvs[uvBase + GEOMETRY_UV_INDEXES.U] = uNormalized;
        uvs[uvBase + GEOMETRY_UV_INDEXES.V] = GEOMETRY_UV.V_FLIP_BASE - vNormalized;
        vertexIndex += MATH_COMMON_VALUES.UNIT;
      }
    }
  }
};

// core/constants/cone-geometry.js
var CONE_DEFAULTS = Object.freeze({
  WIDTH: 1,
  HEIGHT: 1.5,
  RADIAL_SEGMENTS: 24,
  HEIGHT_SEGMENTS: 1
});
var CONE_LIMITS = Object.freeze({
  MIN_RADIAL_SEGMENT_COUNT: 3,
  MIN_HEIGHT_SEGMENT_COUNT: 1
});
var CONE_NORMALS = Object.freeze({
  X_ZERO: 0,
  Z_ZERO: 0,
  Y_UP: 1,
  Y_DOWN: -1
});
var CONE_LAYOUT = Object.freeze({
  ORIGIN: 0,
  ZERO_VERTEX_COUNT: 0
});

// core/geometry/cone-geometry.js
var ConeGeometry = class _ConeGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `ConeGeometryOptions` object.
   *
   * @param {ConeGeometryOptions} options     - Options object.
   * @returns {Required<ConeGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("ConeGeometry expects options as an object.");
    }
    const {
      width = CONE_DEFAULTS.WIDTH,
      height = CONE_DEFAULTS.HEIGHT,
      depth = width,
      radialSegments = CONE_DEFAULTS.RADIAL_SEGMENTS,
      heightSegments = CONE_DEFAULTS.HEIGHT_SEGMENTS,
      capped = GEOMETRY_DEFAULTS.CAPPED,
      colors = DEFAULT_VERTEX_COLOR
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof depth !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("ConeGeometry expects width, height or depth as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(depth)) {
      throw new RangeError("ConeGeometry expects finite width, height or depth.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("ConeGeometry expects colors as a Float32Array.");
    }
    return {
      width,
      height,
      depth,
      radialSegments: GeometryUtils.normalizeSegmentCount(radialSegments, "radialSegments", CONE_LIMITS.MIN_RADIAL_SEGMENT_COUNT, "ConeGeometry"),
      heightSegments: GeometryUtils.normalizeSegmentCount(heightSegments, "heightSegments", CONE_LIMITS.MIN_HEIGHT_SEGMENT_COUNT, "ConeGeometry"),
      capped: Boolean(capped),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {ConeGeometryOptions} [options] - Geometry options.
   * @returns {ConeGeometryData}            - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const normalized = _ConeGeometry.#normalizeOptions(options);
    const ringVertexCount = normalized.radialSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const sideVertexCount = normalized.heightSegments * ringVertexCount;
    const capVertexCount = normalized.capped ? ringVertexCount + GEOMETRY_GRID.VERTEX_INCREMENT : CONE_LAYOUT.ZERO_VERTEX_COUNT;
    const vertexCount = sideVertexCount + GEOMETRY_GRID.VERTEX_INCREMENT + capVertexCount;
    const positions = new Float32Array(vertexCount * GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT);
    const normals = new Float32Array(vertexCount * GEOMETRY_LAYOUT.NORMAL_COMPONENT_COUNT);
    const uvs = new Float32Array(vertexCount * GEOMETRY_LAYOUT.UV_COMPONENT_COUNT);
    const apexIndex = _ConeGeometry.#writeSides(positions, normals, uvs, normalized);
    const capCenterIndex = apexIndex + GEOMETRY_GRID.VERTEX_INCREMENT;
    _ConeGeometry.#writeApex(positions, normals, uvs, normalized, apexIndex);
    if (normalized.capped) {
      _ConeGeometry.#writeCapCenter(positions, normals, uvs, normalized, capCenterIndex);
      _ConeGeometry.#writeCapRing(positions, normals, uvs, normalized, capCenterIndex);
    }
    const indexList = _ConeGeometry.#createTriangleIndices(normalized, apexIndex, capCenterIndex);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, indexList);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, normalized.colors);
    return {
      positions,
      normals,
      uvs,
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Computes inverse vector length `(1 / sqrt(x ^ 2 + y ^ 2 + z ^ 2))`.
   * Returns `0`, when the input vector is zero-length.
   *
   * @param {number} x - X component.
   * @param {number} y - Y component.
   * @param {number} z - Z component.
   * @returns {number} - Inverse length.
   * @private
   */
  static #inverseLength(x, y, z) {
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length === MATH_COMMON_VALUES.ZERO) {
      return MATH_COMMON_VALUES.ZERO;
    }
    return MATH_COMMON_VALUES.UNIT / length;
  }
  /**
   * Writes the side rings and returns the apex vertex index.
   *
   * @param {Float32Array} positions                   - Output positions.
   * @param {Float32Array} normals                     - Output normals.
   * @param {Float32Array} uvs                         - Output texture coordinates.
   * @param {Required<ConeGeometryOptions>} normalized - Normalized geometry options.
   * @returns {number}
   * @private
   */
  static #writeSides(positions, normals, uvs, normalized) {
    const halfSizeDivisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const vertexIncrement = GEOMETRY_GRID.VERTEX_INCREMENT;
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const vFlipBase = GEOMETRY_UV.V_FLIP_BASE;
    const fullTurn = GEOMETRY_ANGLES.FULL_TURN;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const uIndex = GEOMETRY_UV_INDEXES.U;
    const vIndex = GEOMETRY_UV_INDEXES.V;
    const radiusX = normalized.width / halfSizeDivisor;
    const radiusZ = normalized.depth / halfSizeDivisor;
    const height = normalized.height;
    const radialSegments = normalized.radialSegments;
    const heightSegments = normalized.heightSegments;
    const ringVertexCount = radialSegments + vertexIncrement;
    const sideRingCount = heightSegments;
    let vertexIndex = MATH_COMMON_VALUES.ZERO;
    for (let heightRingIndex = MATH_COMMON_VALUES.ZERO; heightRingIndex < sideRingCount; heightRingIndex += MATH_COMMON_VALUES.UNIT) {
      const heightNormalized = heightRingIndex / heightSegments;
      const radiusFactor = vFlipBase - heightNormalized;
      const positionY = -height / halfSizeDivisor + heightNormalized * height;
      const currentRadiusX = radiusX * radiusFactor;
      const currentRadiusZ = radiusZ * radiusFactor;
      for (let radialVertexIndex = MATH_COMMON_VALUES.ZERO; radialVertexIndex < ringVertexCount; radialVertexIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = radialVertexIndex / radialSegments;
        const angleRadians = uNormalized * fullTurn;
        const cosTheta = Math.cos(angleRadians);
        const sinTheta = Math.sin(angleRadians);
        const positionX = cosTheta * currentRadiusX;
        const positionZ = sinTheta * currentRadiusZ;
        const positionBaseOffset = vertexIndex * positionComponentCount;
        positions[positionBaseOffset + xComponentIndex] = positionX;
        positions[positionBaseOffset + yComponentIndex] = positionY;
        positions[positionBaseOffset + zComponentIndex] = positionZ;
        const normalX0 = radiusZ * height * cosTheta;
        const normalY0 = radiusX * radiusZ;
        const normalZ0 = radiusX * height * sinTheta;
        const inverseNormalLength = _ConeGeometry.#inverseLength(normalX0, normalY0, normalZ0);
        const uvBaseOffset = vertexIndex * uvComponentCount;
        normals[positionBaseOffset + xComponentIndex] = normalX0 * inverseNormalLength;
        normals[positionBaseOffset + yComponentIndex] = normalY0 * inverseNormalLength;
        normals[positionBaseOffset + zComponentIndex] = normalZ0 * inverseNormalLength;
        uvs[uvBaseOffset + uIndex] = uNormalized;
        uvs[uvBaseOffset + vIndex] = vFlipBase - heightNormalized;
        vertexIndex += MATH_COMMON_VALUES.UNIT;
      }
    }
    return vertexIndex;
  }
  /**
   * Writes the apex position, upward normal and texture coordinates.
   *
   * @param {Float32Array} positions                   - Output positions.
   * @param {Float32Array} normals                     - Output normals.
   * @param {Float32Array} uvs                         - Output texture coordinates.
   * @param {Required<ConeGeometryOptions>} normalized - Normalized geometry options.
   * @param {number} apexIndex                         - Apex index.
   * @private
   */
  static #writeApex(positions, normals, uvs, normalized, apexIndex) {
    const halfSizeDivisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const uIndex = GEOMETRY_UV_INDEXES.U;
    const vIndex = GEOMETRY_UV_INDEXES.V;
    const xZero = CONE_NORMALS.X_ZERO;
    const zZero = CONE_NORMALS.Z_ZERO;
    const center = GEOMETRY_UV.CENTER;
    const height = normalized.height;
    const apexBaseOffset = apexIndex * positionComponentCount;
    positions[apexBaseOffset + xComponentIndex] = CONE_LAYOUT.ORIGIN;
    positions[apexBaseOffset + yComponentIndex] = height / halfSizeDivisor;
    positions[apexBaseOffset + zComponentIndex] = CONE_LAYOUT.ORIGIN;
    normals[apexBaseOffset + xComponentIndex] = xZero;
    normals[apexBaseOffset + yComponentIndex] = CONE_NORMALS.Y_UP;
    normals[apexBaseOffset + zComponentIndex] = zZero;
    const apexUvOffset = apexIndex * uvComponentCount;
    uvs[apexUvOffset + uIndex] = center;
    uvs[apexUvOffset + vIndex] = CONE_LAYOUT.ORIGIN;
  }
  /**
   * Writes the bottom cap center and its downward normal.
   *
   * @param {Float32Array} positions                   - Output positions.
   * @param {Float32Array} normals                     - Output normals.
   * @param {Float32Array} uvs                         - Output texture coordinates.
   * @param {Required<ConeGeometryOptions>} normalized - Normalized geometry options.
   * @param {number} capCenterIndex                    - Cap center index.
   * @private
   */
  static #writeCapCenter(positions, normals, uvs, normalized, capCenterIndex) {
    const halfSizeDivisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const uIndex = GEOMETRY_UV_INDEXES.U;
    const vIndex = GEOMETRY_UV_INDEXES.V;
    const xZero = CONE_NORMALS.X_ZERO;
    const zZero = CONE_NORMALS.Z_ZERO;
    const center = GEOMETRY_UV.CENTER;
    const yDown = CONE_NORMALS.Y_DOWN;
    const height = normalized.height;
    const capCenterBaseOffset = capCenterIndex * positionComponentCount;
    positions[capCenterBaseOffset + xComponentIndex] = CONE_LAYOUT.ORIGIN;
    positions[capCenterBaseOffset + yComponentIndex] = -height / halfSizeDivisor;
    positions[capCenterBaseOffset + zComponentIndex] = CONE_LAYOUT.ORIGIN;
    normals[capCenterBaseOffset + xComponentIndex] = xZero;
    normals[capCenterBaseOffset + yComponentIndex] = yDown;
    normals[capCenterBaseOffset + zComponentIndex] = zZero;
    const capCenterUvOffset = capCenterIndex * uvComponentCount;
    uvs[capCenterUvOffset + uIndex] = center;
    uvs[capCenterUvOffset + vIndex] = center;
  }
  /**
   * Writes the bottom cap rim with radial texture coordinates.
   *
   * @param {Float32Array} positions                   - Output positions.
   * @param {Float32Array} normals                     - Output normals.
   * @param {Float32Array} uvs                         - Output texture coordinates.
   * @param {Required<ConeGeometryOptions>} normalized - Normalized geometry options.
   * @param {number} capCenterIndex                    - Cap center index.
   * @private
   */
  static #writeCapRing(positions, normals, uvs, normalized, capCenterIndex) {
    const halfSizeDivisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const vertexIncrement = GEOMETRY_GRID.VERTEX_INCREMENT;
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const fullTurn = GEOMETRY_ANGLES.FULL_TURN;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    const uIndex = GEOMETRY_UV_INDEXES.U;
    const vIndex = GEOMETRY_UV_INDEXES.V;
    const xZero = CONE_NORMALS.X_ZERO;
    const zZero = CONE_NORMALS.Z_ZERO;
    const center = GEOMETRY_UV.CENTER;
    const yDown = CONE_NORMALS.Y_DOWN;
    const doubleSizeMultiplier = GEOMETRY_SIZES.DOUBLE_SIZE_MULTIPLIER;
    const radiusX = normalized.width / halfSizeDivisor;
    const radiusZ = normalized.depth / halfSizeDivisor;
    const height = normalized.height;
    const radialSegments = normalized.radialSegments;
    const ringVertexCount = radialSegments + vertexIncrement;
    let vertexIndex = capCenterIndex + GEOMETRY_GRID.VERTEX_INCREMENT;
    for (let radialVertexIndex = MATH_COMMON_VALUES.ZERO; radialVertexIndex < ringVertexCount; radialVertexIndex += MATH_COMMON_VALUES.UNIT) {
      const uNormalized = radialVertexIndex / radialSegments;
      const angleRadians = uNormalized * fullTurn;
      const cosTheta = Math.cos(angleRadians);
      const sinTheta = Math.sin(angleRadians);
      const positionX = cosTheta * radiusX;
      const positionZ = sinTheta * radiusZ;
      const positionBaseOffset = vertexIndex * positionComponentCount;
      positions[positionBaseOffset + xComponentIndex] = positionX;
      positions[positionBaseOffset + yComponentIndex] = -height / halfSizeDivisor;
      positions[positionBaseOffset + zComponentIndex] = positionZ;
      normals[positionBaseOffset + xComponentIndex] = xZero;
      normals[positionBaseOffset + yComponentIndex] = yDown;
      normals[positionBaseOffset + zComponentIndex] = zZero;
      const uvBaseOffset = vertexIndex * uvComponentCount;
      uvs[uvBaseOffset + uIndex] = radiusX === MATH_COMMON_VALUES.ZERO ? center : positionX / (radiusX * doubleSizeMultiplier) + center;
      uvs[uvBaseOffset + vIndex] = radiusZ === MATH_COMMON_VALUES.ZERO ? center : positionZ / (radiusZ * doubleSizeMultiplier) + center;
      vertexIndex += MATH_COMMON_VALUES.UNIT;
    }
  }
  /**
   * Connects the side rings, apex and optional bottom cap.
   *
   * @param {Required<ConeGeometryOptions>} normalized - Normalized geometry options.
   * @param {number} apexIndex                         - Apex index.
   * @param {number} capCenterIndex                    - Cap center index.
   * @returns {number[]}
   * @private
   */
  static #createTriangleIndices(normalized, apexIndex, capCenterIndex) {
    const vertexIncrement = GEOMETRY_GRID.VERTEX_INCREMENT;
    const nextVertexOffset = GEOMETRY_GRID.NEXT_VERTEX_OFFSET;
    const radialSegments = normalized.radialSegments;
    const heightSegments = normalized.heightSegments;
    const ringVertexCount = radialSegments + vertexIncrement;
    const sideRingCount = heightSegments;
    const hasCap = normalized.capped;
    const solidTriangleIndices = [];
    GeometryUtils.appendGridTriangleIndices(solidTriangleIndices, radialSegments, sideRingCount - vertexIncrement);
    const topRingStartIndex = (sideRingCount - vertexIncrement) * ringVertexCount;
    for (let radialIndex = MATH_COMMON_VALUES.ZERO; radialIndex < radialSegments; radialIndex += MATH_COMMON_VALUES.UNIT) {
      const topLeftVertexIndex = topRingStartIndex + radialIndex;
      const topRightVertexIndex = topLeftVertexIndex + nextVertexOffset;
      solidTriangleIndices.push(topLeftVertexIndex, apexIndex, topRightVertexIndex);
    }
    if (hasCap) {
      _ConeGeometry.#appendCapIndices(solidTriangleIndices, radialSegments, capCenterIndex);
    }
    return solidTriangleIndices;
  }
  /**
   * Appends the triangle fan around the bottom cap center.
   *
   * @param {number[]} solidTriangleIndices - Output triangle indexes.
   * @param {number} radialSegments         - Radial segments.
   * @param {number} capCenterIndex         - Cap center index.
   * @private
   */
  static #appendCapIndices(solidTriangleIndices, radialSegments, capCenterIndex) {
    const vertexIncrement = GEOMETRY_GRID.VERTEX_INCREMENT;
    const capRingStartIndex = capCenterIndex + vertexIncrement;
    for (let radialIndex = MATH_COMMON_VALUES.ZERO; radialIndex < radialSegments; radialIndex += MATH_COMMON_VALUES.UNIT) {
      const capLeftVertexIndex = capRingStartIndex + radialIndex;
      const capRightVertexIndex = capRingStartIndex + radialIndex + vertexIncrement;
      solidTriangleIndices.push(capCenterIndex, capRightVertexIndex, capLeftVertexIndex);
    }
  }
};

// core/constants/pyramid-geometry.js
var PYRAMID_DEFAULTS = Object.freeze({
  WIDTH: 1,
  HEIGHT: 1.5,
  BASE_SEGMENT_COUNT: 1,
  HEIGHT_SEGMENT_COUNT: 1
});
var PYRAMID_LIMITS = Object.freeze({ MIN_SEGMENT_COUNT: 1 });
var PYRAMID_LAYOUT = Object.freeze({
  NEGATIVE_ONE_VALUE: -1,
  APEX_UV_U: 0.5,
  APEX_UV_V: 0
});
var PYRAMID_DIRECTIONS = Object.freeze({
  FRONT: GEOMETRY_DIRECTIONS.POSITIVE_Z,
  RIGHT: GEOMETRY_DIRECTIONS.POSITIVE_X,
  BACK: GEOMETRY_DIRECTIONS.NEGATIVE_Z,
  LEFT: GEOMETRY_DIRECTIONS.NEGATIVE_X
});

// core/geometry/pyramid-geometry.js
var PyramidGeometry = class _PyramidGeometry extends GeneratedGeometry {
  /**
   * Normalizes constructor input to a `PyramidGeometryOptions` object.
   *
   * @param {PyramidGeometryOptions} options     - Options object.
   * @returns {Required<PyramidGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError("PyramidGeometry expects options as an object.");
    }
    const {
      width = PYRAMID_DEFAULTS.WIDTH,
      height = PYRAMID_DEFAULTS.HEIGHT,
      depth = width,
      widthSegments = PYRAMID_DEFAULTS.BASE_SEGMENT_COUNT,
      depthSegments = widthSegments,
      heightSegments = PYRAMID_DEFAULTS.HEIGHT_SEGMENT_COUNT,
      capped = GEOMETRY_DEFAULTS.CAPPED,
      colors = DEFAULT_VERTEX_COLOR
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof height !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof depth !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError("PyramidGeometry expects width, height or depth as numbers.");
    }
    if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(depth)) {
      throw new RangeError("PyramidGeometry expects finite width, height or depth.");
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("PyramidGeometry expects colors as a Float32Array.");
    }
    return {
      width,
      height,
      depth,
      widthSegments: GeometryUtils.normalizeSegmentCount(widthSegments, "widthSegments", PYRAMID_LIMITS.MIN_SEGMENT_COUNT, "PyramidGeometry"),
      depthSegments: GeometryUtils.normalizeSegmentCount(depthSegments, "depthSegments", PYRAMID_LIMITS.MIN_SEGMENT_COUNT, "PyramidGeometry"),
      heightSegments: GeometryUtils.normalizeSegmentCount(heightSegments, "heightSegments", PYRAMID_LIMITS.MIN_SEGMENT_COUNT, "PyramidGeometry"),
      capped: Boolean(capped),
      colors
    };
  }
  /**
   * Generates vertex and index buffers from construction options.
   *
   * @param {PyramidGeometryOptions} [options] - Geometry options.
   * @returns {PyramidGeometryData}            - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const normalized = _PyramidGeometry.#normalizeOptions(options);
    const buffers = { positions: [], normals: [], uvs: [], indicesSolid: [] };
    let vertexOffset = MATH_COMMON_VALUES.ZERO;
    if (normalized.capped) {
      vertexOffset = _PyramidGeometry.#appendBottom(buffers, normalized);
    }
    const vertexCount = _PyramidGeometry.#appendSides(buffers, normalized, vertexOffset);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, buffers.indicesSolid);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, normalized.colors);
    return {
      positions: new Float32Array(buffers.positions),
      normals: new Float32Array(buffers.normals),
      uvs: new Float32Array(buffers.uvs),
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Appends a bottom base grid `XZ plane` with a `-Y` normal.
   *
   * @param {number[]} positions        - Output positions (flat vec3).
   * @param {number[]} normals          - Output normals (flat vec3).
   * @param {number[]} uvs              - Output UVs (flat vec2).
   * @param {number[]} indicesSolid     - Output solid indices.
   * @param {number} vertexOffset       - Starting vertex index.
   * @param {number} halfWidth          - Half base width.
   * @param {number} halfDepth          - Half base depth.
   * @param {number} halfHeight         - Half pyramid height.
   * @param {number} widthSegments      - Base subdivisions along X.
   * @param {number} depthSegments      - Base subdivisions along Z.
   * @returns {PyramidBaseAppendResult} - Base append result.
   * @private
   */
  static #appendBase(positions, normals, uvs, indicesSolid, vertexOffset, halfWidth, halfDepth, halfHeight, widthSegments, depthSegments) {
    const centerOffset = GEOMETRY_GRID.CENTER_OFFSET;
    const zeroValue = MATH_COMMON_VALUES.ZERO;
    const xSegments = widthSegments;
    const zSegments = depthSegments;
    const xVertexCount = xSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const zVertexCount = zSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const baseY = -halfHeight;
    const fullWidth = halfWidth * GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const fullDepth = halfDepth * GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    for (let zIndex = MATH_COMMON_VALUES.ZERO; zIndex < zVertexCount; zIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = zIndex / zSegments;
      const positionZ = (vNormalized - centerOffset) * fullDepth;
      for (let xIndex = MATH_COMMON_VALUES.ZERO; xIndex < xVertexCount; xIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = xIndex / xSegments;
        const positionX = (uNormalized - centerOffset) * fullWidth;
        positions.push(positionX, baseY, positionZ);
        normals.push(zeroValue, PYRAMID_LAYOUT.NEGATIVE_ONE_VALUE, zeroValue);
        uvs.push(uNormalized, GEOMETRY_UV.V_FLIP_BASE - vNormalized);
      }
    }
    GeometryUtils.appendGridTriangleIndices(indicesSolid, xSegments, zSegments, vertexOffset, true);
    return { vertexCount: xVertexCount * zVertexCount };
  }
  /**
   * Appends a single planar side face subdivided into a grid.
   * The face uses a flat normal (sharp edges).
   *
   * @param {Object} buffers        - Output vertex and index lists.
   * @param {number} vertexOffset   - Starting vertex index.
   * @param {number[]} baseStart    - Base edge start point [x, y, z].
   * @param {number[]} baseEnd      - Base edge end point [x, y, z].
   * @param {number[]} apex         - Apex point [x, y, z].
   * @param {number} edgeSegments   - Subdivisions along the base edge.
   * @param {number} heightSegments - Subdivisions along the face height.
   * @param {number[]} outwardHint  - Expected outward direction hint.
   * @returns {number}              - Number of vertices appended.
   * @private
   */
  static #appendSideFace(buffers, vertexOffset, baseStart, baseEnd, apex, edgeSegments, heightSegments, outwardHint) {
    const { positions, normals, uvs, indicesSolid } = buffers;
    const vertexIncrement = GEOMETRY_GRID.VERTEX_INCREMENT;
    const nextVertexOffset = GEOMETRY_GRID.NEXT_VERTEX_OFFSET;
    let edgeStart = baseStart;
    let edgeEnd = baseEnd;
    let faceNormal = _PyramidGeometry.#computeFaceNormal(edgeStart, edgeEnd, apex);
    if (_PyramidGeometry.#dot(faceNormal, outwardHint) < MATH_COMMON_VALUES.ZERO) {
      edgeStart = baseEnd;
      edgeEnd = baseStart;
      faceNormal = _PyramidGeometry.#computeFaceNormal(edgeStart, edgeEnd, apex);
    }
    const edgeVertexCount = edgeSegments + vertexIncrement;
    const ringCount = heightSegments;
    const faceVertexCount = ringCount * edgeVertexCount + vertexIncrement;
    for (let ringIndex = MATH_COMMON_VALUES.ZERO; ringIndex < ringCount; ringIndex += MATH_COMMON_VALUES.UNIT) {
      const heightNormalized = ringIndex / heightSegments;
      const rowStart = _PyramidGeometry.#lerp3(edgeStart, apex, heightNormalized);
      const rowEnd = _PyramidGeometry.#lerp3(edgeEnd, apex, heightNormalized);
      for (let edgeIndex = MATH_COMMON_VALUES.ZERO; edgeIndex < edgeVertexCount; edgeIndex += MATH_COMMON_VALUES.UNIT) {
        const edgeNormalized = edgeIndex / edgeSegments;
        const point = _PyramidGeometry.#lerp3(rowStart, rowEnd, edgeNormalized);
        positions.push(point[MATH_VECTOR3_INDEXES.X], point[MATH_VECTOR3_INDEXES.Y], point[MATH_VECTOR3_INDEXES.Z]);
        normals.push(faceNormal[MATH_VECTOR3_INDEXES.X], faceNormal[MATH_VECTOR3_INDEXES.Y], faceNormal[MATH_VECTOR3_INDEXES.Z]);
        uvs.push(edgeNormalized, GEOMETRY_UV.V_FLIP_BASE - heightNormalized);
      }
    }
    positions.push(apex[MATH_VECTOR3_INDEXES.X], apex[MATH_VECTOR3_INDEXES.Y], apex[MATH_VECTOR3_INDEXES.Z]);
    normals.push(faceNormal[MATH_VECTOR3_INDEXES.X], faceNormal[MATH_VECTOR3_INDEXES.Y], faceNormal[MATH_VECTOR3_INDEXES.Z]);
    uvs.push(PYRAMID_LAYOUT.APEX_UV_U, PYRAMID_LAYOUT.APEX_UV_V);
    const apexVertexIndex = vertexOffset + faceVertexCount - vertexIncrement;
    GeometryUtils.appendGridTriangleIndices(indicesSolid, edgeSegments, ringCount - vertexIncrement, vertexOffset);
    const topRingStartVertexIndex = vertexOffset + (ringCount - vertexIncrement) * edgeVertexCount;
    for (let edgeIndex = MATH_COMMON_VALUES.ZERO; edgeIndex < edgeSegments; edgeIndex += MATH_COMMON_VALUES.UNIT) {
      const topLeftVertexIndex = topRingStartVertexIndex + edgeIndex;
      const topRightVertexIndex = topLeftVertexIndex + nextVertexOffset;
      indicesSolid.push(topLeftVertexIndex, apexVertexIndex, topRightVertexIndex);
    }
    return faceVertexCount;
  }
  /**
   * Computes a normalized face normal from 3 points.
   *
   * @param {number[]} pointA - Point A [x, y, z].
   * @param {number[]} pointB - Point B [x, y, z].
   * @param {number[]} pointC - Point C [x, y, z].
   * @returns {number[]}      - Normalized normal vector [x, y, z].
   * @private
   */
  static #computeFaceNormal(pointA, pointB, pointC) {
    const vectorAB = [
      pointB[MATH_VECTOR3_INDEXES.X] - pointA[MATH_VECTOR3_INDEXES.X],
      pointB[MATH_VECTOR3_INDEXES.Y] - pointA[MATH_VECTOR3_INDEXES.Y],
      pointB[MATH_VECTOR3_INDEXES.Z] - pointA[MATH_VECTOR3_INDEXES.Z]
    ];
    const vectorAC = [
      pointC[MATH_VECTOR3_INDEXES.X] - pointA[MATH_VECTOR3_INDEXES.X],
      pointC[MATH_VECTOR3_INDEXES.Y] - pointA[MATH_VECTOR3_INDEXES.Y],
      pointC[MATH_VECTOR3_INDEXES.Z] - pointA[MATH_VECTOR3_INDEXES.Z]
    ];
    const normalX0 = vectorAB[MATH_VECTOR3_INDEXES.Y] * vectorAC[MATH_VECTOR3_INDEXES.Z] - vectorAB[MATH_VECTOR3_INDEXES.Z] * vectorAC[MATH_VECTOR3_INDEXES.Y];
    const normalY0 = vectorAB[MATH_VECTOR3_INDEXES.Z] * vectorAC[MATH_VECTOR3_INDEXES.X] - vectorAB[MATH_VECTOR3_INDEXES.X] * vectorAC[MATH_VECTOR3_INDEXES.Z];
    const normalZ0 = vectorAB[MATH_VECTOR3_INDEXES.X] * vectorAC[MATH_VECTOR3_INDEXES.Y] - vectorAB[MATH_VECTOR3_INDEXES.Y] * vectorAC[MATH_VECTOR3_INDEXES.X];
    const inverseNormalLength = _PyramidGeometry.#inverseLength(normalX0, normalY0, normalZ0);
    return [normalX0 * inverseNormalLength, normalY0 * inverseNormalLength, normalZ0 * inverseNormalLength];
  }
  /**
   * Linear interpolation between points A and B.
   *
   * @param {number[]} pointA            - Point A [x, y, z].
   * @param {number[]} pointB            - Point B [x, y, z].
   * @param {number} interpolationFactor - Interpolation factor.
   * @returns {number[]}                 - Interpolated point [x, y, z].
   * @private
   */
  static #lerp3(pointA, pointB, interpolationFactor) {
    return [
      pointA[MATH_VECTOR3_INDEXES.X] + (pointB[MATH_VECTOR3_INDEXES.X] - pointA[MATH_VECTOR3_INDEXES.X]) * interpolationFactor,
      pointA[MATH_VECTOR3_INDEXES.Y] + (pointB[MATH_VECTOR3_INDEXES.Y] - pointA[MATH_VECTOR3_INDEXES.Y]) * interpolationFactor,
      pointA[MATH_VECTOR3_INDEXES.Z] + (pointB[MATH_VECTOR3_INDEXES.Z] - pointA[MATH_VECTOR3_INDEXES.Z]) * interpolationFactor
    ];
  }
  /**
   * Dot product of two `vec3` arrays.
   *
   * @param {number[]} vectorA - Vector A.
   * @param {number[]} vectorB - Vector B.
   * @returns {number}         - Dot product.
   * @private
   */
  static #dot(vectorA, vectorB) {
    return vectorA[MATH_VECTOR3_INDEXES.X] * vectorB[MATH_VECTOR3_INDEXES.X] + vectorA[MATH_VECTOR3_INDEXES.Y] * vectorB[MATH_VECTOR3_INDEXES.Y] + vectorA[MATH_VECTOR3_INDEXES.Z] * vectorB[MATH_VECTOR3_INDEXES.Z];
  }
  /**
   * Computes inverse vector length `(1 / sqrt(x ^ 2 + y ^ 2 + z ^ 2))`.
   * Returns 0 when the input vector is zero-length.
   *
   * @param {number} x - X component.
   * @param {number} y - Y component.
   * @param {number} z - Z component.
   * @returns {number} - Inverse length.
   * @private
   */
  static #inverseLength(x, y, z) {
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length === MATH_COMMON_VALUES.ZERO) {
      return MATH_COMMON_VALUES.ZERO;
    }
    return MATH_COMMON_VALUES.UNIT / length;
  }
  /**
   * Appends the optional bottom grid before the side faces.
   *
   * @param {Object} buffers                           - Output vertex and index lists.
   * @param {Required<PyramidGeometryOptions>} options - Normalized geometry options.
   * @returns {number} - Number of base vertices.
   * @private
   */
  static #appendBottom(buffers, options) {
    const divisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const result = _PyramidGeometry.#appendBase(
      buffers.positions,
      buffers.normals,
      buffers.uvs,
      buffers.indicesSolid,
      MATH_COMMON_VALUES.ZERO,
      options.width / divisor,
      options.depth / divisor,
      options.height / divisor,
      options.widthSegments,
      options.depthSegments
    );
    return result.vertexCount;
  }
  /**
   * Appends the front, right, back and left faces in their existing order.
   *
   * @param {Object} buffers                           - Output vertex and index lists.
   * @param {Required<PyramidGeometryOptions>} options - Normalized geometry options.
   * @param {number} vertexOffset                      - First side vertex.
   * @returns {number}                                 - Total vertex count after appending all sides.
   * @private
   */
  static #appendSides(buffers, options, vertexOffset) {
    const divisor = GEOMETRY_SIZES.HALF_SIZE_DIVISOR;
    const halfWidth = options.width / divisor;
    const halfDepth = options.depth / divisor;
    const halfHeight = options.height / divisor;
    const apex = [MATH_COMMON_VALUES.ZERO, halfHeight, MATH_COMMON_VALUES.ZERO];
    const frontLeft = [-halfWidth, -halfHeight, halfDepth];
    const frontRight = [halfWidth, -halfHeight, halfDepth];
    const backRight = [halfWidth, -halfHeight, -halfDepth];
    const backLeft = [-halfWidth, -halfHeight, -halfDepth];
    const heightSegments = options.heightSegments;
    const appendFace = (firstCorner, secondCorner, segmentCount, direction) => {
      vertexOffset += _PyramidGeometry.#appendSideFace(
        buffers,
        vertexOffset,
        firstCorner,
        secondCorner,
        apex,
        segmentCount,
        heightSegments,
        direction
      );
    };
    appendFace(frontLeft, frontRight, options.widthSegments, PYRAMID_DIRECTIONS.FRONT);
    appendFace(frontRight, backRight, options.depthSegments, PYRAMID_DIRECTIONS.RIGHT);
    appendFace(backRight, backLeft, options.widthSegments, PYRAMID_DIRECTIONS.BACK);
    appendFace(backLeft, frontLeft, options.depthSegments, PYRAMID_DIRECTIONS.LEFT);
    return vertexOffset;
  }
};

// core/geometry/custom-geometry.js
var CustomGeometry = class _CustomGeometry extends GeneratedGeometry {
  /**
   * @param {CustomGeometryOptions} options - Geometry buffers.
   * @returns {GeneratedGeometryData}       - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError("CustomGeometry expects options as a plain object.");
    }
    const {
      positions,
      indices,
      wireframeIndices = GEOMETRY_DEFAULTS.WIREFRAME_INDICES,
      colors = GEOMETRY_DEFAULTS.COLORS,
      uvs = GEOMETRY_DEFAULTS.UVS,
      normals = GEOMETRY_DEFAULTS.NORMALS
    } = options;
    if (!(positions instanceof Float32Array)) {
      throw new TypeError("CustomGeometry expects positions as Float32Array.");
    }
    if (positions.length % GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT !== MATH_COMMON_VALUES.ZERO) {
      throw new RangeError("CustomGeometry expects positions length to be a multiple of 3.");
    }
    const vertexCount = positions.length / GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const solidIndexBuffer = _CustomGeometry.#normalizeIndices(vertexCount, indices, "indices");
    const wireIndexBuffer = _CustomGeometry.#normalizeWireframeIndices(vertexCount, solidIndexBuffer, wireframeIndices);
    const colorBuffer = _CustomGeometry.#normalizeColors(vertexCount, colors);
    const uvBuffer = _CustomGeometry.#normalizeOptionalFloat32Array(uvs, "uvs");
    const normalBuffer = _CustomGeometry.#normalizeOptionalFloat32Array(normals, "normals");
    return {
      positions,
      colors: colorBuffer,
      indicesSolid: solidIndexBuffer,
      indicesWireframe: wireIndexBuffer,
      uvs: uvBuffer,
      normals: normalBuffer
    };
  }
  /**
   * Normalizes solid indices input to a typed array.
   *
   * @param {number} vertexCount                           - Total vertex count.
   * @param {number[] | Uint16Array | Uint32Array} indices - Input indices.
   * @param {string} optionName                            - Option name for error reporting.
   * @returns {Uint16Array | Uint32Array}
   * @private
   */
  static #normalizeIndices(vertexCount, indices, optionName) {
    if (Array.isArray(indices)) {
      return GeometryUtils.createIndexArray(vertexCount, indices);
    }
    if (indices instanceof Uint16Array || indices instanceof Uint32Array) {
      return indices;
    }
    throw new TypeError(`CustomGeometry expects ${optionName} as an array, Uint16Array or Uint32Array.`);
  }
  /**
   * Normalizes wireframe indices input.
   *
   * @param {number} vertexCount                                           - Total vertex count.
   * @param {Uint16Array | Uint32Array} solidIndices                       - Solid triangle indices.
   * @param {number[] | Uint16Array | Uint32Array | null} wireframeIndices - Wireframe indices.
   * @returns {Uint16Array | Uint32Array}
   * @private
   */
  static #normalizeWireframeIndices(vertexCount, solidIndices, wireframeIndices) {
    if (wireframeIndices === null || wireframeIndices === void 0) {
      return GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, solidIndices);
    }
    if (Array.isArray(wireframeIndices)) {
      return GeometryUtils.createIndexArray(vertexCount, wireframeIndices);
    }
    if (wireframeIndices instanceof Uint16Array || wireframeIndices instanceof Uint32Array) {
      return wireframeIndices;
    }
    throw new TypeError("CustomGeometry expects wireframeIndices as an array, Uint16Array, Uint32Array or null.");
  }
  /**
   * Normalizes optional colors input.
   *
   * @param {number} vertexCount         - Total vertex count.
   * @param {Float32Array | null} colors - Colors input.
   * @returns {Float32Array | null}
   * @private
   */
  static #normalizeColors(vertexCount, colors) {
    if (colors === null || colors === void 0) {
      return null;
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError("CustomGeometry expects colors as Float32Array or null.");
    }
    return GeometryUtils.createColorsFromSpec(vertexCount, colors);
  }
  /**
   * Normalizes optional float arrays.
   *
   * @param {Float32Array | null} value - Buffer value.
   * @param {string} optionName         - Option name for error reporting.
   * @returns {Float32Array | null}
   * @private
   */
  static #normalizeOptionalFloat32Array(value, optionName) {
    if (value === null || value === void 0) {
      return null;
    }
    if (!(value instanceof Float32Array)) {
      throw new TypeError(`CustomGeometry expects ${optionName} as Float32Array or null.`);
    }
    return value;
  }
};

// core/constants/heightmap-geometry.js
var HEIGHTMAP_SAMPLING = Object.freeze({
  NEAREST: "nearest",
  BILINEAR: "bilinear"
});
var HEIGHTMAP_DEFAULTS = Object.freeze({
  WIDTH: 1,
  DEPTH: 1,
  HEIGHT_SCALE: 1,
  HEIGHT_OFFSET: 0,
  SEGMENTS_X: 1,
  SEGMENTS_Z: 1,
  WIREFRAME_STATE: false,
  FLIP_Y: true,
  SAMPLING: HEIGHTMAP_SAMPLING.NEAREST,
  TERRAIN_COLOR: new Float32Array([0.18, 0.65, 0.28])
});
var HEIGHTMAP_LIMITS = Object.freeze({
  MIN_SEGMENT_COUNT: 1,
  MIN_POSITIVE_VALUE: 0,
  MIN_REQUIRED_STRING_LENGTH: 1
});
var HEIGHTMAP_LAYOUT = Object.freeze({
  BYTES_PER_PIXEL: 4,
  RED_CHANNEL_OFFSET: 0,
  MAX_CHANNEL_VALUE: 255,
  CANVAS_TAG_NAME: "canvas",
  CANVAS_CONTEXT_2D: "2d",
  SOURCE_IMAGE_DATA_FIELD: "imageData",
  SEGMENTS_X_OPTION_NAME: "segmentsX",
  SEGMENTS_Z_OPTION_NAME: "segmentsZ",
  IMAGE_CROSS_ORIGIN_ANON: "anonymous"
});
var HEIGHTMAP_ERRORS = Object.freeze({
  OPTIONS_PLAIN_OBJECT: "HeightmapGeometry expects options as a plain object.",
  WEBGL_CONTEXT: "HeightmapGeometry expects webglContext as a WebGL2RenderingContext.",
  HEIGHTMAP_IMAGE_DATA: "HeightmapGeometry expects heightmapImageData as an ImageData instance or a HeightmapSource with imageData.",
  SIZE_VALUES: "HeightmapGeometry expects width and depth as positive numbers.",
  HEIGHT_SCALE_VALUE: "HeightmapGeometry expects heightScale as a positive number.",
  HEIGHT_OFFSET_VALUE: "HeightmapGeometry expects heightOffset as a finite number.",
  COLORS_BUFFER: "HeightmapGeometry expects colors as a Float32Array.",
  FLIP_Y_VALUE: "HeightmapGeometry expects flipY as a boolean.",
  WIREFRAME_VALUE: "HeightmapGeometry expects isWireframe as a boolean.",
  SAMPLING_VALUE: "HeightmapGeometry expects sampling to be a supported string value.",
  LOAD_URL: "HeightmapGeometry.loadFromUrl expects url as a non-empty string.",
  LOAD_OPTIONS: "HeightmapGeometry.loadFromUrl expects options as a plain object.",
  CANVAS_CONTEXT: "HeightmapGeometry.loadFromUrl failed to acquire a 2D canvas context.",
  LOAD_IMAGE_PREFIX: "Failed to load the heightmap image: "
});

// core/geometry/heightmap-geometry.js
var HeightmapGeometry = class _HeightmapGeometry extends GeneratedGeometry {
  /**
   * Wireframe hint for consumers.
   *
   * @type {boolean}
   * @private
   */
  #isWireframe;
  /**
   * @param {WebGL2RenderingContext} webglContext          - WebGL2 rendering context.
   * @param {ImageData|HeightmapSource} heightmapImageData - Heightmap image data (grayscale) or a wrapped source.
   * @param {HeightmapGeometryOptions} [options={}]        - Geometry options.
   */
  constructor(webglContext, heightmapImageData, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(HEIGHTMAP_ERRORS.WEBGL_CONTEXT);
    }
    const imageData = _HeightmapGeometry.#normalizeHeightmapImageData(heightmapImageData);
    const normalized = _HeightmapGeometry.#normalizeOptions(options);
    super(webglContext, imageData, normalized);
    this.#isWireframe = normalized.isWireframe;
  }
  /**
   * Returns the wireframe hint value from construction options.
   *
   * @returns {boolean}
   */
  get isWireframe() {
    return this.#isWireframe;
  }
  /**
   * Loads heightmap image data from a URL and returns a new `HeightmapGeometry`.
   *
   * @param {WebGL2RenderingContext} webglContext   - WebGL2 rendering context.
   * @param {string} url                            - Image URL (relative or absolute).
   * @param {HeightmapGeometryOptions} [options={}] - Geometry options.
   * @returns {Promise<HeightmapGeometry>}          - Promise, that resolves with created geometry.
   */
  static async loadFromUrl(webglContext, url, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(HEIGHTMAP_ERRORS.WEBGL_CONTEXT);
    }
    if (typeof url !== ECMASCRIPT_TYPEOF_RESULTS.STRING || url.length < HEIGHTMAP_LIMITS.MIN_REQUIRED_STRING_LENGTH) {
      throw new TypeError(HEIGHTMAP_ERRORS.LOAD_URL);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(HEIGHTMAP_ERRORS.LOAD_OPTIONS);
    }
    const image = await _HeightmapGeometry.#loadImage(url);
    const imageData = _HeightmapGeometry.#createImageData(image);
    return new _HeightmapGeometry(webglContext, imageData, options);
  }
  /**
   * Normalizes constructor input to a `HeightmapGeometryOptions` object.
   *
   * @param {HeightmapGeometryOptions} options     - Options object.
   * @returns {Required<HeightmapGeometryOptions>} - Normalized options.
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(HEIGHTMAP_ERRORS.OPTIONS_PLAIN_OBJECT);
    }
    const {
      width = HEIGHTMAP_DEFAULTS.WIDTH,
      depth = HEIGHTMAP_DEFAULTS.DEPTH,
      heightScale = HEIGHTMAP_DEFAULTS.HEIGHT_SCALE,
      heightOffset = HEIGHTMAP_DEFAULTS.HEIGHT_OFFSET,
      segmentsX = HEIGHTMAP_DEFAULTS.SEGMENTS_X,
      segmentsZ = HEIGHTMAP_DEFAULTS.SEGMENTS_Z,
      isWireframe = HEIGHTMAP_DEFAULTS.WIREFRAME_STATE,
      colors = HEIGHTMAP_DEFAULTS.TERRAIN_COLOR,
      flipY = HEIGHTMAP_DEFAULTS.FLIP_Y,
      sampling = HEIGHTMAP_DEFAULTS.SAMPLING
    } = options;
    if (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof depth !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(width) || !Number.isFinite(depth) || width <= HEIGHTMAP_LIMITS.MIN_POSITIVE_VALUE || depth <= HEIGHTMAP_LIMITS.MIN_POSITIVE_VALUE) {
      throw new RangeError(HEIGHTMAP_ERRORS.SIZE_VALUES);
    }
    if (typeof heightScale !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(heightScale) || heightScale <= HEIGHTMAP_LIMITS.MIN_POSITIVE_VALUE) {
      throw new RangeError(HEIGHTMAP_ERRORS.HEIGHT_SCALE_VALUE);
    }
    if (typeof heightOffset !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(heightOffset)) {
      throw new RangeError(HEIGHTMAP_ERRORS.HEIGHT_OFFSET_VALUE);
    }
    if (!(colors instanceof Float32Array)) {
      throw new TypeError(HEIGHTMAP_ERRORS.COLORS_BUFFER);
    }
    if (typeof flipY !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(HEIGHTMAP_ERRORS.FLIP_Y_VALUE);
    }
    if (typeof isWireframe !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(HEIGHTMAP_ERRORS.WIREFRAME_VALUE);
    }
    const normalizedSampling = _HeightmapGeometry.#normalizeSampling(sampling);
    return {
      width,
      depth,
      heightScale,
      heightOffset,
      segmentsX: GeometryUtils.normalizeSegmentCount(segmentsX, HEIGHTMAP_LAYOUT.SEGMENTS_X_OPTION_NAME, HEIGHTMAP_LIMITS.MIN_SEGMENT_COUNT, "HeightmapGeometry"),
      segmentsZ: GeometryUtils.normalizeSegmentCount(segmentsZ, HEIGHTMAP_LAYOUT.SEGMENTS_Z_OPTION_NAME, HEIGHTMAP_LIMITS.MIN_SEGMENT_COUNT, "HeightmapGeometry"),
      isWireframe,
      colors,
      flipY,
      sampling: normalizedSampling
    };
  }
  /**
   * Normalizes sampling mode.
   *
   * @param {string} sampling - Sampling mode input.
   * @returns {string}        - Normalized sampling mode.
   * @private
   */
  static #normalizeSampling(sampling) {
    if (typeof sampling !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(HEIGHTMAP_ERRORS.SAMPLING_VALUE);
    }
    if (sampling === HEIGHTMAP_SAMPLING.NEAREST || sampling === HEIGHTMAP_SAMPLING.BILINEAR) {
      return sampling;
    }
    throw new RangeError(HEIGHTMAP_ERRORS.SAMPLING_VALUE);
  }
  /**
   * Creates full geometry data for a heightmap terrain.
   *
   * @param {ImageData} heightmapImageData               - Heightmap source image data.
   * @param {Required<HeightmapGeometryOptions>} options - Normalized options.
   * @returns {HeightmapGeometryData}                    - Geometry buffers.
   * @protected
   */
  static createGeometryData(heightmapImageData, options) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const widthSegments = options.segmentsX;
    const depthSegments = options.segmentsZ;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const depthVertexCount = depthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const vertexCount = widthVertexCount * depthVertexCount;
    const positions = new Float32Array(vertexCount * positionComponentCount);
    const uvs = new Float32Array(vertexCount * uvComponentCount);
    _HeightmapGeometry.#writeVertices(positions, uvs, heightmapImageData, options);
    const solidTriangleIndices = [];
    GeometryUtils.appendGridTriangleIndices(solidTriangleIndices, widthSegments, depthSegments);
    const indicesSolid = GeometryUtils.createIndexArray(vertexCount, solidTriangleIndices);
    const indicesWireframe = GeometryUtils.createWireframeIndicesFromSolidIndices(vertexCount, indicesSolid);
    const normals = _HeightmapGeometry.#computeVertexNormals(positions, indicesSolid, vertexCount);
    const colors = GeometryUtils.createColorsFromSpec(vertexCount, options.colors);
    return {
      positions,
      normals,
      uvs,
      colors,
      indicesSolid,
      indicesWireframe
    };
  }
  /**
   * Samples the heightmap at the given normalized UV coordinate.
   *
   * @param {ImageData} heightmapImageData               - Heightmap image data.
   * @param {number} uNormalized                         - Normalized U coordinate [0..1].
   * @param {number} vNormalized                         - Normalized V coordinate [0..1].
   * @param {Required<HeightmapGeometryOptions>} options - Normalized options.
   * @returns {number}                                   - Height value in [0..1].
   * @private
   */
  static #sampleHeight(heightmapImageData, uNormalized, vNormalized, options) {
    const heightmapWidth = heightmapImageData.width;
    const heightmapHeight = heightmapImageData.height;
    const vSample = options.flipY ? MATH_COMMON_VALUES.UNIT - vNormalized : vNormalized;
    if (options.sampling === HEIGHTMAP_SAMPLING.BILINEAR) {
      const xFloat = uNormalized * (heightmapWidth - MATH_COMMON_VALUES.UNIT);
      const yFloat = vSample * (heightmapHeight - MATH_COMMON_VALUES.UNIT);
      const x0 = Math.floor(xFloat);
      const y0 = Math.floor(yFloat);
      const x1 = Math.min(x0 + MATH_COMMON_VALUES.UNIT, heightmapWidth - MATH_COMMON_VALUES.UNIT);
      const y1 = Math.min(y0 + MATH_COMMON_VALUES.UNIT, heightmapHeight - MATH_COMMON_VALUES.UNIT);
      const tx = xFloat - x0;
      const ty = yFloat - y0;
      const h00 = _HeightmapGeometry.#getHeightAt(heightmapImageData, x0, y0);
      const h10 = _HeightmapGeometry.#getHeightAt(heightmapImageData, x1, y0);
      const h01 = _HeightmapGeometry.#getHeightAt(heightmapImageData, x0, y1);
      const h11 = _HeightmapGeometry.#getHeightAt(heightmapImageData, x1, y1);
      const h0 = h00 + (h10 - h00) * tx;
      const h1 = h01 + (h11 - h01) * tx;
      return h0 + (h1 - h0) * ty;
    }
    const xIndex = Math.round(uNormalized * (heightmapWidth - MATH_COMMON_VALUES.UNIT));
    const yIndex = Math.round(vSample * (heightmapHeight - MATH_COMMON_VALUES.UNIT));
    return _HeightmapGeometry.#getHeightAt(heightmapImageData, xIndex, yIndex);
  }
  /**
   * Reads normalized height from image data at a pixel coordinate.
   *
   * @param {ImageData} heightmapImageData - Heightmap image data.
   * @param {number} xIndex                - Pixel X coordinate.
   * @param {number} yIndex                - Pixel Y coordinate.
   * @returns {number}                     - Height value in [0..1].
   * @private
   */
  static #getHeightAt(heightmapImageData, xIndex, yIndex) {
    const width = heightmapImageData.width;
    const data = heightmapImageData.data;
    const pixelIndex = (yIndex * width + xIndex) * HEIGHTMAP_LAYOUT.BYTES_PER_PIXEL;
    const redValue = data[pixelIndex + HEIGHTMAP_LAYOUT.RED_CHANNEL_OFFSET];
    return redValue / HEIGHTMAP_LAYOUT.MAX_CHANNEL_VALUE;
  }
  /**
   * Computes per-vertex normals from positions and indices.
   *
   * @param {Float32Array} positions            - Vertex positions.
   * @param {Uint16Array | Uint32Array} indices - Triangle indices.
   * @param {number} vertexCount                - Total vertex count.
   * @returns {Float32Array}                    - Vertex normals.
   * @private
   */
  static #computeVertexNormals(positions, indices, vertexCount) {
    const normals = new Float32Array(vertexCount * GEOMETRY_LAYOUT.NORMAL_COMPONENT_COUNT);
    _HeightmapGeometry.#accumulateFaceNormals(positions, indices, normals);
    _HeightmapGeometry.#normalizeVertexNormals(normals, vertexCount);
    return normals;
  }
  /**
   * Extracts `ImageData` from supported heightmap source formats.
   *
   * @param {ImageData|HeightmapSource} source - Heightmap source.
   * @returns {ImageData}                      - Extracted image data.
   * @private
   */
  static #normalizeHeightmapImageData(source) {
    if (source instanceof ImageData) {
      return source;
    }
    if (source === null || typeof source !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(source)) {
      throw new TypeError(HEIGHTMAP_ERRORS.HEIGHTMAP_IMAGE_DATA);
    }
    const imageData = source[HEIGHTMAP_LAYOUT.SOURCE_IMAGE_DATA_FIELD];
    if (!(imageData instanceof ImageData)) {
      throw new TypeError(HEIGHTMAP_ERRORS.HEIGHTMAP_IMAGE_DATA);
    }
    return imageData;
  }
  /**
   * Loads an `HTMLImageElement` from a URL.
   *
   * @param {string} url                  - Image URL.
   * @returns {Promise<HTMLImageElement>} - Promise, that resolves with a decoded image on `load`, or rejects on `error`.
   * @private
   */
  static #loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = HEIGHTMAP_LAYOUT.IMAGE_CROSS_ORIGIN_ANON;
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(HEIGHTMAP_ERRORS.LOAD_IMAGE_PREFIX + url));
      image.src = url;
    });
  }
  /**
   * Creates ImageData from a loaded image.
   *
   * @param {HTMLImageElement} image - Loaded image element.
   * @returns {ImageData}            - Extracted image data.
   * @private
   */
  static #createImageData(image) {
    const canvas = document.createElement(HEIGHTMAP_LAYOUT.CANVAS_TAG_NAME);
    const context = canvas.getContext(HEIGHTMAP_LAYOUT.CANVAS_CONTEXT_2D);
    if (!context) {
      throw new Error(HEIGHTMAP_ERRORS.CANVAS_CONTEXT);
    }
    canvas.width = image.width;
    canvas.height = image.height;
    context.drawImage(image, MATH_COMMON_VALUES.ZERO, MATH_COMMON_VALUES.ZERO);
    return context.getImageData(MATH_COMMON_VALUES.ZERO, MATH_COMMON_VALUES.ZERO, image.width, image.height);
  }
  /**
   * Heightmap sampling modes.
   *
   * @returns {{ NEAREST: string, BILINEAR: string }}
   */
  static get Sampling() {
    return Object.freeze({
      NEAREST: HEIGHTMAP_SAMPLING.NEAREST,
      BILINEAR: HEIGHTMAP_SAMPLING.BILINEAR
    });
  }
  /**
   * Writes terrain positions and texture coordinates from the heightmap.
   *
   * @param {Float32Array} positions                     - Output positions.
   * @param {Float32Array} uvs                           - Output texture coordinates.
   * @param {ImageData} heightmapImageData               - Source heightmap pixels.
   * @param {Required<HeightmapGeometryOptions>} options - Normalized geometry options.
   * @private
   */
  static #writeVertices(positions, uvs, heightmapImageData, options) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const uvComponentCount = GEOMETRY_LAYOUT.UV_COMPONENT_COUNT;
    const centerOffset = GEOMETRY_GRID.CENTER_OFFSET;
    const widthSegments = options.segmentsX;
    const depthSegments = options.segmentsZ;
    const widthVertexCount = widthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    const depthVertexCount = depthSegments + GEOMETRY_GRID.VERTEX_INCREMENT;
    let vertexIndex = MATH_COMMON_VALUES.ZERO;
    for (let zIndex = MATH_COMMON_VALUES.ZERO; zIndex < depthVertexCount; zIndex += MATH_COMMON_VALUES.UNIT) {
      const vNormalized = zIndex / depthSegments;
      const positionZ = (vNormalized - centerOffset) * options.depth;
      for (let xIndex = MATH_COMMON_VALUES.ZERO; xIndex < widthVertexCount; xIndex += MATH_COMMON_VALUES.UNIT) {
        const uNormalized = xIndex / widthSegments;
        const positionX = (uNormalized - centerOffset) * options.width;
        const height = _HeightmapGeometry.#sampleHeight(
          heightmapImageData,
          uNormalized,
          vNormalized,
          options
        );
        const positionY = height * options.heightScale + options.heightOffset;
        const positionBaseOffset = vertexIndex * positionComponentCount;
        positions[positionBaseOffset + MATH_VECTOR3_INDEXES.X] = positionX;
        positions[positionBaseOffset + MATH_VECTOR3_INDEXES.Y] = positionY;
        positions[positionBaseOffset + MATH_VECTOR3_INDEXES.Z] = positionZ;
        const uvBaseOffset = vertexIndex * uvComponentCount;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.U] = uNormalized;
        uvs[uvBaseOffset + GEOMETRY_UV_INDEXES.V] = vNormalized;
        vertexIndex += MATH_COMMON_VALUES.UNIT;
      }
    }
  }
  /**
   * Adds each triangle normal to the three vertices that share it.
   *
   * @param {Float32Array} positions            - Output positions.
   * @param {Uint16Array | Uint32Array} indices - Indices.
   * @param {Float32Array} normals              - Output normals.
   * @private
   */
  static #accumulateFaceNormals(positions, indices, normals) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    for (let i = MATH_COMMON_VALUES.ZERO; i < indices.length; i += GEOMETRY_LAYOUT.TRIANGLE_INDEX_COUNT) {
      const indexA = indices[i + GEOMETRY_TRIANGLE_INDEXES.FIRST] * positionComponentCount;
      const indexB = indices[i + GEOMETRY_TRIANGLE_INDEXES.SECOND] * positionComponentCount;
      const indexC = indices[i + GEOMETRY_TRIANGLE_INDEXES.THIRD] * positionComponentCount;
      const ax = positions[indexA + xComponentIndex];
      const ay = positions[indexA + yComponentIndex];
      const az = positions[indexA + zComponentIndex];
      const bx = positions[indexB + xComponentIndex];
      const by = positions[indexB + yComponentIndex];
      const bz = positions[indexB + zComponentIndex];
      const cx = positions[indexC + xComponentIndex];
      const cy = positions[indexC + yComponentIndex];
      const cz = positions[indexC + zComponentIndex];
      const abx = bx - ax;
      const aby = by - ay;
      const abz = bz - az;
      const acx = cx - ax;
      const acy = cy - ay;
      const acz = cz - az;
      const crossX = aby * acz - abz * acy;
      const crossY = abz * acx - abx * acz;
      const crossZ = abx * acy - aby * acx;
      normals[indexA + xComponentIndex] += crossX;
      normals[indexA + yComponentIndex] += crossY;
      normals[indexA + zComponentIndex] += crossZ;
      normals[indexB + xComponentIndex] += crossX;
      normals[indexB + yComponentIndex] += crossY;
      normals[indexB + zComponentIndex] += crossZ;
      normals[indexC + xComponentIndex] += crossX;
      normals[indexC + yComponentIndex] += crossY;
      normals[indexC + zComponentIndex] += crossZ;
    }
  }
  /**
   * Normalizes accumulated vertex normals while preserving zero-length normals.
   *
   * @param {Float32Array} normals - Output normals.
   * @param {number} vertexCount   - Vertex count.
   * @private
   */
  static #normalizeVertexNormals(normals, vertexCount) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const xComponentIndex = MATH_VECTOR3_INDEXES.X;
    const yComponentIndex = MATH_VECTOR3_INDEXES.Y;
    const zComponentIndex = MATH_VECTOR3_INDEXES.Z;
    for (let vertexIndex = MATH_COMMON_VALUES.ZERO; vertexIndex < vertexCount; vertexIndex += MATH_COMMON_VALUES.UNIT) {
      const baseIndex = vertexIndex * positionComponentCount;
      const nx = normals[baseIndex + xComponentIndex];
      const ny = normals[baseIndex + yComponentIndex];
      const nz = normals[baseIndex + zComponentIndex];
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (length > MATH_COMMON_VALUES.ZERO) {
        const inverseLength = MATH_COMMON_VALUES.UNIT / length;
        normals[baseIndex + xComponentIndex] = nx * inverseLength;
        normals[baseIndex + yComponentIndex] = ny * inverseLength;
        normals[baseIndex + zComponentIndex] = nz * inverseLength;
      }
    }
  }
};

// core/constants/points-geometry.js
var POINTS_DEFAULTS = Object.freeze({ POSITIONS: null });

// core/geometry/points-geometry.js
var PointsGeometry = class _PointsGeometry extends GeneratedGeometry {
  /**
   * @param {PointsGeometryOptions} options - Points geometry options.
   * @throws {TypeError}                      When inputs are invalid.
   * @returns {GeneratedGeometryData}       - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError("PointsGeometry expects options as a plain object.");
    }
    const {
      positions = POINTS_DEFAULTS.POSITIONS,
      colors = GEOMETRY_DEFAULTS.COLORS
    } = options;
    if (!Array.isArray(positions)) {
      throw new TypeError("PointsGeometry expects positions as an array of Vector3.");
    }
    for (const point of positions) {
      if (!(point instanceof Vector3)) {
        throw new TypeError("PointsGeometry expects all positions to be Vector3 instances.");
      }
    }
    if (colors !== null && !(colors instanceof Float32Array)) {
      throw new TypeError("PointsGeometry expects colors as a Float32Array or null.");
    }
    const positionsBuffer = _PointsGeometry.#createPositionsArray(positions);
    const vertexCount = positions.length;
    const colorBuffer = colors ? GeometryUtils.createColorsFromSpec(vertexCount, colors) : null;
    const indices = GeometryUtils.createSequentialIndexArray(vertexCount);
    return {
      positions: positionsBuffer,
      colors: colorBuffer,
      indicesSolid: indices,
      indicesWireframe: indices,
      uvs: null,
      normals: null,
      primitiveOptions: {
        solidPrimitive: PRIMITIVE_POINTS,
        wireframePrimitive: PRIMITIVE_POINTS
      }
    };
  }
  /**
   * @param {Vector3[]} positions - Input positions.
   * @returns {Float32Array}
   * @private
   */
  static #createPositionsArray(positions) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const buffer = new Float32Array(positions.length * positionComponentCount);
    for (let index = MATH_COMMON_VALUES.ZERO; index < positions.length; index += MATH_COMMON_VALUES.UNIT) {
      const baseIndex = index * positionComponentCount;
      const point = positions[index];
      buffer[baseIndex + MATH_VECTOR3_INDEXES.X] = point.x;
      buffer[baseIndex + MATH_VECTOR3_INDEXES.Y] = point.y;
      buffer[baseIndex + MATH_VECTOR3_INDEXES.Z] = point.z;
    }
    return buffer;
  }
};

// core/constants/polyline-geometry.js
var POLYLINE_LIMITS = Object.freeze({ MIN_VERTEX_COUNT: 2 });
var POLYLINE_DEFAULTS = Object.freeze({ LOOP: false });

// core/geometry/polyline-geometry.js
var PolylineGeometry = class _PolylineGeometry extends GeneratedGeometry {
  /**
   * @param {PolylineGeometryOptions} options - Polyline geometry options.
   * @throws {TypeError}                        When inputs are invalid.
   * @throws {RangeError}                       When positions are invalid.
   * @returns {GeneratedGeometryData}         - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError("PolylineGeometry expects options as a plain object.");
    }
    const {
      positions,
      loop = POLYLINE_DEFAULTS.LOOP,
      colors = GEOMETRY_DEFAULTS.COLORS
    } = options;
    if (!Array.isArray(positions)) {
      throw new TypeError("PolylineGeometry expects positions as an array of Vector3.");
    }
    if (positions.length < POLYLINE_LIMITS.MIN_VERTEX_COUNT) {
      throw new RangeError("PolylineGeometry expects at least 2 points.");
    }
    for (const point of positions) {
      if (!(point instanceof Vector3)) {
        throw new TypeError("PolylineGeometry expects all positions to be the Vector3 instances.");
      }
    }
    if (typeof loop !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("PolylineGeometry expects loop as a boolean.");
    }
    if (colors !== null && !(colors instanceof Float32Array)) {
      throw new TypeError("PolylineGeometry expects colors as Float32Array or null.");
    }
    const positionsBuffer = _PolylineGeometry.#createPositionsArray(positions);
    const vertexCount = positions.length;
    const colorBuffer = colors ? GeometryUtils.createColorsFromSpec(vertexCount, colors) : null;
    const indices = GeometryUtils.createSequentialIndexArray(vertexCount);
    const primitive = loop ? PRIMITIVE_LINE_LOOP : PRIMITIVE_LINE_STRIP;
    return {
      positions: positionsBuffer,
      colors: colorBuffer,
      indicesSolid: indices,
      indicesWireframe: indices,
      uvs: null,
      normals: null,
      primitiveOptions: {
        solidPrimitive: primitive,
        wireframePrimitive: primitive
      }
    };
  }
  /**
   * @param {Vector3[]} positions - Input positions.
   * @returns {Float32Array}
   * @private
   */
  static #createPositionsArray(positions) {
    const positionComponentCount = GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const buffer = new Float32Array(positions.length * positionComponentCount);
    for (let index = MATH_COMMON_VALUES.ZERO; index < positions.length; index += MATH_COMMON_VALUES.UNIT) {
      const baseIndex = index * positionComponentCount;
      const point = positions[index];
      buffer[baseIndex + MATH_VECTOR3_INDEXES.X] = point.x;
      buffer[baseIndex + MATH_VECTOR3_INDEXES.Y] = point.y;
      buffer[baseIndex + MATH_VECTOR3_INDEXES.Z] = point.z;
    }
    return buffer;
  }
};

// core/constants/tube-line-geometry.js
var TUBE_LINE_CAP_TYPES = Object.freeze({
  NONE: "none",
  FLAT: "flat"
});
var TUBE_LINE_LIMITS = Object.freeze({
  MIN_POINT_COUNT: 2,
  MIN_RADIAL_SEGMENTS: 3
});
var TUBE_LINE_DEFAULTS = Object.freeze({
  RADIUS: 0.05,
  WIDTH: null,
  RADIAL_SEGMENTS: 8,
  CLOSED: false,
  CAP_TYPE: TUBE_LINE_CAP_TYPES.NONE
});
var TUBE_LINE_ERRORS = Object.freeze({
  INVALID_CAP_TYPE: 'TubeLineGeometry expects capType to be "none" or "flat".'
});
var TUBE_LINE_LAYOUT = Object.freeze({
  NORMALIZE_EPSILON: 1e-8,
  CAP_CENTER_COUNT: 2
});
var TUBE_LINE_NORMALS = Object.freeze({
  UP_AXIS_X: 0,
  UP_AXIS_Y: 1,
  UP_AXIS_Z: 0,
  FALLBACK_AXIS_X: 1,
  FALLBACK_AXIS_Y: 0,
  FALLBACK_AXIS_Z: 0,
  SECOND_FALLBACK_AXIS_X: 0,
  SECOND_FALLBACK_AXIS_Y: 0,
  SECOND_FALLBACK_AXIS_Z: 1
});

// core/geometry/tube-line-geometry.js
var TubeLineGeometry = class _TubeLineGeometry extends GeneratedGeometry {
  /**
   * @param {TubeLineGeometryOptions} options - Tube geometry options.
   * @throws {TypeError}                        When inputs are invalid.
   * @throws {RangeError}                       When numeric inputs are out of range.
   * @returns {GeneratedGeometryData}         - Generated CPU buffers.
   * @protected
   */
  static createGeometryData(options = {}) {
    const normalized = _TubeLineGeometry.#normalizeOptions(options);
    const { positions, radius, width, radialSegments, closed, capType } = normalized;
    const resolvedRadius = width !== null ? width / GEOMETRY_SIZES.HALF_SIZE_DIVISOR : radius;
    const baseVertexCount = positions.length * radialSegments;
    const addCaps = capType === TUBE_LINE_CAP_TYPES.FLAT && !closed;
    const extraCapVertices = addCaps ? TUBE_LINE_LAYOUT.CAP_CENTER_COUNT : MATH_COMMON_VALUES.ZERO;
    const totalVertexCount = baseVertexCount + extraCapVertices;
    const positionsBuffer = new Float32Array(totalVertexCount * GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT);
    _TubeLineGeometry.#writeRingPositions(positionsBuffer, positions, radialSegments, resolvedRadius, closed);
    if (addCaps) {
      _TubeLineGeometry.#writeCapCenters(positionsBuffer, positions, baseVertexCount);
    }
    const indices = _TubeLineGeometry.#buildIndices(positions.length, radialSegments, closed, addCaps, baseVertexCount);
    const wireframeIndices = GeometryUtils.createWireframeIndicesFromSolidIndices(totalVertexCount, indices);
    return {
      positions: positionsBuffer,
      colors: null,
      indicesSolid: indices,
      indicesWireframe: wireframeIndices,
      uvs: null,
      normals: null,
      primitiveOptions: {
        solidPrimitive: PRIMITIVE_TRIANGLES,
        wireframePrimitive: PRIMITIVE_LINES
      }
    };
  }
  /**
   * @param {Float32Array} buffer   - Output positions buffer.
   * @param {Vector3[]} positions   - Input path positions.
   * @param {number} radialSegments - Radial segment count.
   * @param {number} radius         - Tube radius.
   * @param {boolean} closed        - Whether path is closed.
   * @private
   */
  static #writeRingPositions(buffer, positions, radialSegments, radius, closed) {
    const pointCount = positions.length;
    for (let index = MATH_COMMON_VALUES.ZERO; index < pointCount; index += MATH_COMMON_VALUES.UNIT) {
      const previousIndex = _TubeLineGeometry.#getPreviousIndex(index, pointCount, closed);
      const nextIndex = _TubeLineGeometry.#getNextIndex(index, pointCount, closed);
      const tangent = _TubeLineGeometry.#computeTangent(positions[previousIndex], positions[nextIndex]);
      const normal = _TubeLineGeometry.#computeNormal(tangent);
      const binormal = _TubeLineGeometry.#computeBinormal(tangent, normal);
      const ringBase = index * radialSegments;
      const point = positions[index];
      for (let segmentIndex = MATH_COMMON_VALUES.ZERO; segmentIndex < radialSegments; segmentIndex += MATH_COMMON_VALUES.UNIT) {
        const angle = GEOMETRY_ANGLES.FULL_TURN * (segmentIndex / radialSegments);
        const cosAngle = Math.cos(angle);
        const sinAngle = Math.sin(angle);
        const offsetX = (normal.x * cosAngle + binormal.x * sinAngle) * radius;
        const offsetY = (normal.y * cosAngle + binormal.y * sinAngle) * radius;
        const offsetZ = (normal.z * cosAngle + binormal.z * sinAngle) * radius;
        const vertexIndex = ringBase + segmentIndex;
        const baseIndex = vertexIndex * GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
        buffer[baseIndex + MATH_VECTOR3_INDEXES.X] = point.x + offsetX;
        buffer[baseIndex + MATH_VECTOR3_INDEXES.Y] = point.y + offsetY;
        buffer[baseIndex + MATH_VECTOR3_INDEXES.Z] = point.z + offsetZ;
      }
    }
  }
  /**
   * @param {Float32Array} buffer    - Output positions buffer.
   * @param {Vector3[]} positions    - Input path positions.
   * @param {number} baseVertexCount - Base vertex count before caps.
   * @private
   */
  static #writeCapCenters(buffer, positions, baseVertexCount) {
    const startBaseIndex = baseVertexCount * GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const endBaseIndex = (baseVertexCount + MATH_COMMON_VALUES.UNIT) * GEOMETRY_LAYOUT.POSITION_COMPONENT_COUNT;
    const startPoint = positions[MATH_COMMON_VALUES.ZERO];
    const endPoint = positions[positions.length - MATH_COMMON_VALUES.UNIT];
    buffer[startBaseIndex + MATH_VECTOR3_INDEXES.X] = startPoint.x;
    buffer[startBaseIndex + MATH_VECTOR3_INDEXES.Y] = startPoint.y;
    buffer[startBaseIndex + MATH_VECTOR3_INDEXES.Z] = startPoint.z;
    buffer[endBaseIndex + MATH_VECTOR3_INDEXES.X] = endPoint.x;
    buffer[endBaseIndex + MATH_VECTOR3_INDEXES.Y] = endPoint.y;
    buffer[endBaseIndex + MATH_VECTOR3_INDEXES.Z] = endPoint.z;
  }
  /**
   * @param {number} pointCount      - Number of path points.
   * @param {number} radialSegments  - Radial segment count.
   * @param {boolean} closed         - Whether path is closed.
   * @param {boolean} addCaps        - Whether caps are added.
   * @param {number} baseVertexCount - Base vertex count before caps.
   * @returns {Uint16Array | Uint32Array}
   * @private
   */
  static #buildIndices(pointCount, radialSegments, closed, addCaps, baseVertexCount) {
    const segmentCount = closed ? pointCount : pointCount - MATH_COMMON_VALUES.UNIT;
    const indices = [];
    for (let segmentIndex = MATH_COMMON_VALUES.ZERO; segmentIndex < segmentCount; segmentIndex += MATH_COMMON_VALUES.UNIT) {
      const ringStart = segmentIndex * radialSegments;
      const nextRingStart = (segmentIndex + MATH_COMMON_VALUES.UNIT) % pointCount * radialSegments;
      for (let radialIndex = MATH_COMMON_VALUES.ZERO; radialIndex < radialSegments; radialIndex += MATH_COMMON_VALUES.UNIT) {
        const nextRadialIndex = (radialIndex + MATH_COMMON_VALUES.UNIT) % radialSegments;
        const groupA = ringStart + radialIndex;
        const groupB = ringStart + nextRadialIndex;
        const groupC = nextRingStart + radialIndex;
        const groupD = nextRingStart + nextRadialIndex;
        indices.push(groupA, groupC, groupB);
        indices.push(groupB, groupC, groupD);
      }
    }
    if (addCaps) {
      const startCenterIndex = baseVertexCount;
      const endCenterIndex = baseVertexCount + MATH_COMMON_VALUES.UNIT;
      const startRingStart = MATH_COMMON_VALUES.ZERO;
      const endRingStart = (pointCount - MATH_COMMON_VALUES.UNIT) * radialSegments;
      for (let radialIndex = MATH_COMMON_VALUES.ZERO; radialIndex < radialSegments; radialIndex += MATH_COMMON_VALUES.UNIT) {
        const nextRadialIndex = (radialIndex + MATH_COMMON_VALUES.UNIT) % radialSegments;
        const startA = startRingStart + radialIndex;
        const startB = startRingStart + nextRadialIndex;
        indices.push(startCenterIndex, startB, startA);
        const endA = endRingStart + radialIndex;
        const endB = endRingStart + nextRadialIndex;
        indices.push(endCenterIndex, endA, endB);
      }
    }
    return GeometryUtils.createIndexArray(baseVertexCount + (addCaps ? TUBE_LINE_LAYOUT.CAP_CENTER_COUNT : MATH_COMMON_VALUES.ZERO), indices);
  }
  /**
   * @param {number} index   - Current index.
   * @param {number} count   - Total count.
   * @param {boolean} closed - Whether path is closed.
   * @returns {number}
   * @private
   */
  static #getPreviousIndex(index, count, closed) {
    if (index > MATH_COMMON_VALUES.ZERO) {
      return index - MATH_COMMON_VALUES.UNIT;
    }
    return closed ? count - MATH_COMMON_VALUES.UNIT : index;
  }
  /**
   * @param {number} index   - Current index.
   * @param {number} count   - Total count.
   * @param {boolean} closed - Whether path is closed.
   * @returns {number}
   * @private
   */
  static #getNextIndex(index, count, closed) {
    if (index < count - MATH_COMMON_VALUES.UNIT) {
      return index + MATH_COMMON_VALUES.UNIT;
    }
    return closed ? MATH_COMMON_VALUES.ZERO : index;
  }
  /**
   * @param {Vector3} pointA - Start point.
   * @param {Vector3} pointB - End point.
   * @returns {Vector3}
   * @private
   */
  static #computeTangent(pointA, pointB) {
    const deltaX = pointB.x - pointA.x;
    const deltaY = pointB.y - pointA.y;
    const deltaZ = pointB.z - pointA.z;
    const length = Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);
    if (length <= TUBE_LINE_LAYOUT.NORMALIZE_EPSILON) {
      return new Vector3(
        MATH_COMMON_VALUES.ZERO,
        MATH_COMMON_VALUES.UNIT,
        MATH_COMMON_VALUES.ZERO
      );
    }
    return new Vector3(deltaX / length, deltaY / length, deltaZ / length);
  }
  /**
   * @param {Vector3} tangent - Tangent direction.
   * @returns {Vector3}
   * @private
   */
  static #computeNormal(tangent) {
    let normalX = tangent.y * TUBE_LINE_NORMALS.UP_AXIS_Z - tangent.z * TUBE_LINE_NORMALS.UP_AXIS_Y;
    let normalY = tangent.z * TUBE_LINE_NORMALS.UP_AXIS_X - tangent.x * TUBE_LINE_NORMALS.UP_AXIS_Z;
    let normalZ = tangent.x * TUBE_LINE_NORMALS.UP_AXIS_Y - tangent.y * TUBE_LINE_NORMALS.UP_AXIS_X;
    let length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);
    if (length <= TUBE_LINE_LAYOUT.NORMALIZE_EPSILON) {
      normalX = tangent.y * TUBE_LINE_NORMALS.FALLBACK_AXIS_Z - tangent.z * TUBE_LINE_NORMALS.FALLBACK_AXIS_Y;
      normalY = tangent.z * TUBE_LINE_NORMALS.FALLBACK_AXIS_X - tangent.x * TUBE_LINE_NORMALS.FALLBACK_AXIS_Z;
      normalZ = tangent.x * TUBE_LINE_NORMALS.FALLBACK_AXIS_Y - tangent.y * TUBE_LINE_NORMALS.FALLBACK_AXIS_X;
      length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);
    }
    if (length <= TUBE_LINE_LAYOUT.NORMALIZE_EPSILON) {
      normalX = tangent.y * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_Z - tangent.z * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_Y;
      normalY = tangent.z * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_X - tangent.x * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_Z;
      normalZ = tangent.x * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_Y - tangent.y * TUBE_LINE_NORMALS.SECOND_FALLBACK_AXIS_X;
      length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ);
    }
    if (length <= TUBE_LINE_LAYOUT.NORMALIZE_EPSILON) {
      return new Vector3(MATH_COMMON_VALUES.UNIT, MATH_COMMON_VALUES.ZERO, MATH_COMMON_VALUES.ZERO);
    }
    return new Vector3(normalX / length, normalY / length, normalZ / length);
  }
  /**
   * @param {Vector3} tangent - Tangent direction.
   * @param {Vector3} normal  - Normal vector.
   * @returns {Vector3}
   * @private
   */
  static #computeBinormal(tangent, normal) {
    const binormalX = tangent.y * normal.z - tangent.z * normal.y;
    const binormalY = tangent.z * normal.x - tangent.x * normal.z;
    const binormalZ = tangent.x * normal.y - tangent.y * normal.x;
    const length = Math.sqrt(binormalX * binormalX + binormalY * binormalY + binormalZ * binormalZ);
    if (length <= TUBE_LINE_LAYOUT.NORMALIZE_EPSILON) {
      return new Vector3(
        MATH_COMMON_VALUES.ZERO,
        MATH_COMMON_VALUES.ZERO,
        MATH_COMMON_VALUES.ZERO
      );
    }
    return new Vector3(binormalX / length, binormalY / length, binormalZ / length);
  }
  /**
   * Validates the path and tube options before allocating geometry buffers.
   *
   * @param {TubeLineGeometryOptions} options - Normalized geometry options.
   * @returns {Required<TubeLineGeometryOptions>}
   * @private
   */
  static #normalizeOptions(options) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError("TubeLineGeometry expects options as a plain object.");
    }
    const {
      positions,
      radius = TUBE_LINE_DEFAULTS.RADIUS,
      width = TUBE_LINE_DEFAULTS.WIDTH,
      radialSegments = TUBE_LINE_DEFAULTS.RADIAL_SEGMENTS,
      closed = TUBE_LINE_DEFAULTS.CLOSED,
      capType = TUBE_LINE_DEFAULTS.CAP_TYPE
    } = options;
    if (!Array.isArray(positions)) {
      throw new TypeError("TubeLineGeometry expects positions as an array of Vector3.");
    }
    if (positions.length < TUBE_LINE_LIMITS.MIN_POINT_COUNT) {
      throw new RangeError("TubeLineGeometry expects at least the 2 points.");
    }
    for (const point of positions) {
      if (!(point instanceof Vector3)) {
        throw new TypeError("TubeLineGeometry expects all positions to be the Vector3 instances.");
      }
    }
    if (typeof radius !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(radius) || radius <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError("TubeLineGeometry expects radius as a positive number.");
    }
    if (width !== null && (typeof width !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(width) || width <= MATH_COMMON_VALUES.ZERO)) {
      throw new RangeError("TubeLineGeometry expects width as a positive number or null.");
    }
    if (!Number.isInteger(radialSegments) || radialSegments < TUBE_LINE_LIMITS.MIN_RADIAL_SEGMENTS) {
      throw new RangeError("TubeLineGeometry expects radialSegments as an integer >= 3.");
    }
    if (typeof closed !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError("TubeLineGeometry expects closed as a boolean.");
    }
    if (capType !== TUBE_LINE_CAP_TYPES.NONE && capType !== TUBE_LINE_CAP_TYPES.FLAT) {
      throw new RangeError(TUBE_LINE_ERRORS.INVALID_CAP_TYPE);
    }
    return { positions, radius, width, radialSegments, closed, capType };
  }
};

// core/constants/solid-color-material.js
var SOLID_COLOR_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${MATERIAL_ATTRIBUTES.POSITION}) in vec3 a_position;
uniform mat4 ${MATERIAL_UNIFORMS.MATRIX};

void main() {
    gl_Position = ${MATERIAL_UNIFORMS.MATRIX} * vec4(a_position, 1.0);
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
uniform vec3  ${MATERIAL_UNIFORMS.COLOR};
uniform float ${MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    outColor = vec4(${MATERIAL_UNIFORMS.COLOR}, ${MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/exception-messages/solid-color-material.js
var SOLID_COLOR_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "SolidColorMaterial expects an options object (plain object).",
  COLOR_TYPE: "SolidColorMaterial.setColor expects a number[] or Float32Array.",
  COLOR_LENGTH: "SolidColorMaterial.setColor expects exactly 3 components [red, green, blue]."
});

// core/material/solid-color-material.js
var SolidColorMaterial = class extends Material {
  /**
   * Current RGB color stored as Float32Array([red, green, blue]).
   *
   * @type {Float32Array}
   * @private
   */
  #color = new Float32Array(MATERIAL_DEFAULT_COLOR);
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to compile shaders.
   * @param {SolidColorMaterialOptions} [options] - Material options.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(SOLID_COLOR_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const sources = SOLID_COLOR_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
    try {
      this.#initialize(options);
    } catch (error) {
      shaderProgram.dispose();
      throw error;
    }
  }
  /**
   * Applies per-object uniforms.
   *
   * @param {Float32Array} matrix4 - Transformation matrix passed as u_matrix.
   */
  apply(matrix4) {
    const shaderProgram = this.shaderProgram;
    const uniforms = MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.MATRIX, matrix4);
    shaderProgram.setVector3(uniforms.COLOR, this.#color);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
  }
  /**
   * Sets the RGB color.
   *
   * @param {Float32Array | number[]} color - [red, green, blue] in [0..1] range.
   */
  setColor(color) {
    if (!Array.isArray(color) && !(color instanceof Float32Array)) {
      throw new TypeError(SOLID_COLOR_MATERIAL_EXCEPTION_MESSAGES.COLOR_TYPE);
    }
    if (color.length !== MATH_LAYOUT.VECTOR3_ELEMENT_COUNT) {
      throw new TypeError(SOLID_COLOR_MATERIAL_EXCEPTION_MESSAGES.COLOR_LENGTH);
    }
    this.#color.set(color);
  }
  /**
   * Returns the internal color buffer.
   * Note: returned Float32Array is mutable.
   *
   * @returns {Float32Array}
   */
  get color() {
    return this.#color;
  }
  /**
   * Applies the initial settings after the shader program has been created.
   *
   * @param {SolidColorMaterialOptions} options - Initial material settings.
   * @private
   */
  #initialize(options) {
    const { color } = options;
    if (color !== void 0) {
      this.setColor(color);
    }
  }
};

// core/constants/textured-material.js
var TEXTURED_MATERIAL_UNIFORMS = Object.freeze({ DIFFUSE_TEXTURE: "u_diffuseTexture" });
var TEXTURED_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${MATERIAL_ATTRIBUTES.POSITION}) in vec3 a_position;
layout(location = ${MATERIAL_ATTRIBUTES.UV}) in vec2 a_uv;
uniform mat4 ${MATERIAL_UNIFORMS.MATRIX};
out vec2 v_uv;

void main() {
    gl_Position = ${MATERIAL_UNIFORMS.MATRIX} * vec4(a_position, 1.0);
    v_uv        = a_uv;
}
`,
  FRAGMENT: `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D ${TEXTURED_MATERIAL_UNIFORMS.DIFFUSE_TEXTURE};
uniform float ${MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    vec4 sampledColor = texture(${TEXTURED_MATERIAL_UNIFORMS.DIFFUSE_TEXTURE}, v_uv);
    outColor          = vec4(sampledColor.rgb, sampledColor.a * ${MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/exception-messages/textured-material.js
var TEXTURED_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "TexturedMaterial expects options as an object.",
  TEXTURE_TYPE: "`TexturedMaterial` expects `options.texture` as `Texture2D`.",
  TEXTURE_UNIT_TYPE: "`TexturedMaterial` expects `options.textureUnitIndex` as a non-negative integer.",
  TEXTURE_OWNERSHIP_TYPE: "`TexturedMaterial` expects `options.ownsTexture` as boolean.",
  PROGRAM_OWNERSHIP_TYPE: "`TexturedMaterial` expects `options.ownsShaderProgram` as boolean.",
  REPLACEMENT_TEXTURE_TYPE: "`TexturedMaterial.setDiffuseTexture` expects texture as `Texture2D`.",
  REPLACEMENT_OPTIONS_OBJECT: "`TexturedMaterial.setDiffuseTexture` expects options as an object.",
  REPLACEMENT_OWNERSHIP_TYPE: "`TexturedMaterial.setDiffuseTexture` expects options.ownsTexture as boolean."
});

// core/material/textured-material.js
var TexturedMaterial = class _TexturedMaterial extends Material {
  /**
   * Diffuse texture bound to the shader sampler.
   *
   * @type {Texture2D}
   * @private
   */
  #diffuseTexture;
  /**
   * WebGL texture unit index used to bind the diffuse texture (TEXTURE0 + unitIndex).
   *
   * @type {number}
   * @private
   */
  #textureUnitIndex;
  /**
   * Indicates whether this material owns the diffuse texture resource.
   * When true, `TexturedMaterial.dispose()` will dispose the texture.
   *
   * @type {boolean}
   * @private
   */
  #ownsDiffuseTexture = MATERIAL_DEFAULTS.OWNS_TEXTURE;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to create shaders and upload uniforms.
   * @param {TexturedMaterialOptions} [options]   - Optional configuration for the material.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const sources = TEXTURED_MATERIAL_SHADERS;
    const settings = _TexturedMaterial.#resolveOptions(options);
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    const { texture, textureUnitIndex, ownsTexture, ownsShaderProgram } = settings;
    super(webglContext, shaderProgram, { ownsShaderProgram });
    try {
      this.#diffuseTexture = texture || new Texture2D(webglContext);
      this.#textureUnitIndex = textureUnitIndex;
      this.#ownsDiffuseTexture = ownsTexture || !texture;
    } catch (error) {
      shaderProgram.dispose();
      throw error;
    }
  }
  /**
   * Uploads uniforms and binds the texture for a draw call.
   *
   * @param {Float32Array} matrix4 - 'Model-View-Projection' matrix (4x4).
   */
  apply(matrix4) {
    this.use();
    const shaderProgram = this.shaderProgram;
    const uniforms = MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.MATRIX, matrix4);
    shaderProgram.setTexture2D(TEXTURED_MATERIAL_UNIFORMS.DIFFUSE_TEXTURE, this.#diffuseTexture, this.#textureUnitIndex);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
  }
  /**
   * Returns the current diffuse texture.
   *
   * @returns {Texture2D}
   */
  get diffuseTexture() {
    return this.#diffuseTexture;
  }
  /**
   * Replaces the diffuse texture.
   *
   * @param {Texture2D} texture                     - New texture instance.
   * @param {Object} [options]                      - Optional ownership configuration.
   * @param {boolean} [options.ownsTexture = false] - If true, dispose will dispose the texture.
   */
  setDiffuseTexture(texture, options = {}) {
    if (!(texture instanceof Texture2D)) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.REPLACEMENT_TEXTURE_TYPE);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.REPLACEMENT_OPTIONS_OBJECT);
    }
    const { ownsTexture = MATERIAL_DEFAULTS.OWNS_TEXTURE } = options;
    if (typeof ownsTexture !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.REPLACEMENT_OWNERSHIP_TYPE);
    }
    if (this.#ownsDiffuseTexture && texture !== this.#diffuseTexture) {
      this.#diffuseTexture.dispose();
    }
    this.#diffuseTexture = texture;
    this.#ownsDiffuseTexture = ownsTexture;
  }
  /**
   * Disposes GPU resources owned by the material.
   */
  dispose() {
    if (this.isDisposed) {
      return;
    }
    if (this.#ownsDiffuseTexture) {
      this.#diffuseTexture.dispose();
      this.#ownsDiffuseTexture = false;
    }
    super.dispose();
  }
  /**
   * Resolves and validates ownership and texture options before allocation.
   *
   * @param {TexturedMaterialOptions} options - Material options.
   * @returns {TexturedMaterialOptions}       - Resolved settings.
   * @private
   */
  static #resolveOptions(options) {
    const {
      texture,
      textureUnitIndex = MATERIAL_TEXTURE_UNITS.DEFAULT,
      ownsTexture = MATERIAL_DEFAULTS.OWNS_TEXTURE,
      ownsShaderProgram = MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    } = options;
    if (texture !== void 0 && !(texture instanceof Texture2D)) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.TEXTURE_TYPE);
    }
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < MATERIAL_TEXTURE_UNITS.MIN) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.TEXTURE_UNIT_TYPE);
    }
    if (typeof ownsTexture !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.TEXTURE_OWNERSHIP_TYPE);
    }
    if (typeof ownsShaderProgram !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(TEXTURED_MATERIAL_EXCEPTION_MESSAGES.PROGRAM_OWNERSHIP_TYPE);
    }
    return { texture, textureUnitIndex, ownsTexture, ownsShaderProgram };
  }
};

// core/constants/normal-material.js
var NORMAL_MATERIAL_VALUES = Object.freeze({
  NORMAL_COLOR_SCALE: 0.5,
  NORMAL_COLOR_BIAS: 0.5
});
var NORMAL_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${MATERIAL_ATTRIBUTES.POSITION}) in vec3 a_position;
layout(location = ${MATERIAL_ATTRIBUTES.NORMAL}) in vec3 a_normal;
uniform mat4 ${MATERIAL_UNIFORMS.MATRIX};
out vec3 v_normal;

void main() {
    gl_Position = ${MATERIAL_UNIFORMS.MATRIX} * vec4(a_position, 1.0);
    v_normal    = a_normal;
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_normal;
uniform float ${MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    vec3 normalizedNormal = normalize(v_normal);
    vec3 normalColor      = (normalizedNormal * ${NORMAL_MATERIAL_VALUES.NORMAL_COLOR_SCALE}) + ${NORMAL_MATERIAL_VALUES.NORMAL_COLOR_BIAS};
    outColor              = vec4(normalColor, ${MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/material/normal-material.js
var NormalMaterial = class extends Material {
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to compile shaders.
   */
  constructor(webglContext) {
    const sources = NORMAL_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
  }
  /**
   * Applies per-object uniforms.
   *
   * @param {Float32Array} matrix4 - Transformation matrix passed as `u_matrix`.
   */
  apply(matrix4) {
    const shaderProgram = this.shaderProgram;
    const uniforms = MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.MATRIX, matrix4);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
  }
};

// core/constants/lambert-material.js
var LAMBERT_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.POSITION_LOCATION}) in vec3 a_position;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.NORMAL_LOCATION}) in vec3 a_normal;
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX};
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX};
out vec3 v_normal;

void main() {
    gl_Position = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX} * vec4(a_position, 1.0);
    v_normal    = (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX} * vec4(a_normal, 0.0)).xyz;
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_normal;
uniform vec3  ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR};
uniform vec3  ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    vec3 surface_normal = normalize(v_normal);

    if (!gl_FrontFacing) {
        surface_normal = -surface_normal;
    }

    vec3 light_direction    = normalize(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION});
    float diffuse_intensity = max(dot(surface_normal, light_direction), 0.0) * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH};
    float lit_intensity     = clamp(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH} + diffuse_intensity, 0.0, 1.0);
    float light_intensity   = mix(1.0, lit_intensity, ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED});
    outColor                = vec4(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR} * light_intensity, ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/exception-messages/lambert-material.js
var LAMBERT_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "`LambertMaterial` expects an options object (plain object)."
});

// core/material/lambert-material.js
var LambertMaterial = class extends DirectionalLightMaterial {
  /**
   * Creates a new `LambertMaterial`.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to compile shaders.
   * @param {LambertMaterialOptions} [options]    - Material options.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(LAMBERT_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const sources = LAMBERT_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, options, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
  }
};

// core/constants/phong-material.js
var PHONG_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.POSITION_LOCATION}) in vec3 a_position;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.NORMAL_LOCATION}) in vec3 a_normal;
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX};
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_MATRIX};
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX};
out vec3 v_worldPosition;
out vec3 v_normal;

void main() {
    gl_Position     = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX} * vec4(a_position, 1.0);
    v_worldPosition = (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_MATRIX} * vec4(a_position, 1.0)).xyz;
    v_normal        = (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX} * vec4(a_normal, 0.0)).xyz;
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_worldPosition;
in vec3 v_normal;
uniform vec3  ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR};
uniform vec3  ${MATERIAL_UNIFORMS.SPECULAR_COLOR};
uniform vec3  ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION};
uniform vec3  ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.CAMERA_POSITION};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED};
uniform float ${MATERIAL_UNIFORMS.SPECULAR_STRENGTH};
uniform float ${MATERIAL_UNIFORMS.SHININESS};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    vec3 surface_normal = normalize(v_normal);

    if (!gl_FrontFacing) {
        surface_normal = -surface_normal;
    }

    vec3 light_direction     = normalize(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION});
    vec3 view_direction      = normalize(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.CAMERA_POSITION} - v_worldPosition);
    float lighting_enabled   = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED};
    float diffuse_intensity  = max(dot(surface_normal, light_direction), 0.0) * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH};
    float specular_intensity = 0.0;

    if (diffuse_intensity > 0.0) {
        vec3 reflection_direction = reflect(-light_direction, surface_normal);
        float specular_base       = max(dot(view_direction, reflection_direction), 0.0);
        specular_intensity        = pow(specular_base, ${MATERIAL_UNIFORMS.SHININESS});
    }

    vec3 ambient  = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR} * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH};
    vec3 diffuse  = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR} * (diffuse_intensity * lighting_enabled);
    vec3 specular = ${MATERIAL_UNIFORMS.SPECULAR_COLOR}
        * (specular_intensity * ${MATERIAL_UNIFORMS.SPECULAR_STRENGTH}
        * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH} * lighting_enabled);

    vec3 rgb = ambient + diffuse + specular;
    outColor = vec4(rgb, ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY});
}
`
});
var PHONG_MATERIAL_COLOR_CONTEXT = "`PhongMaterial.setSpecularColor`";

// core/exception-messages/phong-material.js
var PHONG_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "`PhongMaterial` expects an options object (plain object).",
  SPECULAR_STRENGTH_TYPE: "`PhongMaterial.setSpecularStrength` expects a finite number.",
  SHININESS_TYPE: "`PhongMaterial.setShininess` expects a finite number."
});

// core/material/phong-material.js
var PhongMaterial = class extends DirectionalLightMaterial {
  /**
   * Specular color (RGB).
   *
   * @type {Float32Array}
   * @private
   */
  #specularColor = new Float32Array(DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT);
  /**
   * Specular strength multiplier.
   *
   * @type {number}
   * @private
   */
  #specularStrength = MATERIAL_SPECULAR_DEFAULTS.STRENGTH;
  /**
   * Shininess exponent (specular power).
   *
   * @type {number}
   * @private
   */
  #shininess = MATERIAL_SPECULAR_DEFAULTS.SHININESS;
  /**
   * Creates a new `PhongMaterial`.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context, used to compile shaders.
   * @param {PhongMaterialOptions} [options]      - Material options.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(PHONG_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const sources = PHONG_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, options, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
    try {
      this.#initialize(options);
    } catch (error) {
      shaderProgram.dispose();
      throw error;
    }
  }
  /**
   * Uploads Phong-specific uniforms (world matrix, camera position and specular settings).
   *
   * @param {Float32Array} worldMatrix    - World matrix.
   * @param {Float32Array} cameraPosition - Camera position, world space.
   * @protected
   */
  applyAdditionalUniforms(worldMatrix, cameraPosition) {
    const shaderProgram = this.shaderProgram;
    const lightUniforms = DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS;
    const sharedUniforms = MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(lightUniforms.WORLD_MATRIX, worldMatrix);
    shaderProgram.setVector3(lightUniforms.CAMERA_POSITION, cameraPosition);
    shaderProgram.setVector3(sharedUniforms.SPECULAR_COLOR, this.#specularColor);
    shaderProgram.setFloat(sharedUniforms.SPECULAR_STRENGTH, this.#specularStrength);
    shaderProgram.setFloat(sharedUniforms.SHININESS, this.#shininess);
  }
  /**
   * Sets the specular RGB-color.
   *
   * @param {Float32Array | number[]} color - [red, green, blue] in [0..1] range.
   */
  setSpecularColor(color) {
    DirectionalLightMaterial.assertVector3(PHONG_MATERIAL_COLOR_CONTEXT, color);
    this.#specularColor.set(color);
  }
  /**
   * Sets specular strength multiplier.
   *
   * @param {number} value - Specular multiplier.
   */
  setSpecularStrength(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(PHONG_MATERIAL_EXCEPTION_MESSAGES.SPECULAR_STRENGTH_TYPE);
    }
    this.#specularStrength = value;
  }
  /**
   * Sets shininess exponent for the specular highlight.
   *
   * @param {number} value - Shininess exponent.
   */
  setShininess(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(PHONG_MATERIAL_EXCEPTION_MESSAGES.SHININESS_TYPE);
    }
    this.#shininess = value;
  }
  /**
   * Returns the internal specular color buffer.
   *
   * @returns {Float32Array}
   */
  get specularColor() {
    return this.#specularColor;
  }
  /**
   * @returns {number} Specular strength multiplier.
   */
  get specularStrength() {
    return this.#specularStrength;
  }
  /**
   * @returns {number} Shininess exponent.
   */
  get shininess() {
    return this.#shininess;
  }
  /**
   * Applies the initial settings after the shader program has been created.
   *
   * @param {PhongMaterialOptions} options - Initial material settings.
   * @private
   */
  #initialize(options) {
    this.#specularColor.set(MATERIAL_DEFAULT_COLOR);
    const { specularColor, specularStrength, shininess } = options;
    if (specularColor !== void 0) {
      this.setSpecularColor(specularColor);
    }
    if (specularStrength !== void 0) {
      this.setSpecularStrength(specularStrength);
    }
    if (shininess !== void 0) {
      this.setShininess(shininess);
    }
  }
};

// core/constants/points-material.js
var POINTS_MATERIAL_DEFAULTS = Object.freeze({
  POINT_SIZE: 6,
  USE_VERTEX_COLORS: false
});
var POINTS_MATERIAL_UNIFORMS = Object.freeze({
  POINT_SIZE: "u_pointSize",
  USE_VERTEX_COLOR: "u_useVertexColor"
});
var POINTS_MATERIAL_VALUES = Object.freeze({
  POINT_COORD_CENTER: 0.5,
  POINT_COORD_RADIUS: 0.5
});
var POINTS_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${MATERIAL_ATTRIBUTES.POSITION}) in vec3 a_position;
layout(location = ${MATERIAL_ATTRIBUTES.COLOR}) in vec3 a_color;
uniform mat4 ${MATERIAL_UNIFORMS.MATRIX};
uniform vec3 ${MATERIAL_UNIFORMS.COLOR};
uniform float ${POINTS_MATERIAL_UNIFORMS.POINT_SIZE};
uniform float ${POINTS_MATERIAL_UNIFORMS.USE_VERTEX_COLOR};
out vec3 v_color;

void main() {
    gl_Position  = ${MATERIAL_UNIFORMS.MATRIX} * vec4(a_position, ${MATH_COMMON_VALUES.UNIT});
    gl_PointSize = ${POINTS_MATERIAL_UNIFORMS.POINT_SIZE};
    v_color      = mix(${MATERIAL_UNIFORMS.COLOR}, a_color, ${POINTS_MATERIAL_UNIFORMS.USE_VERTEX_COLOR});
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_color;
uniform float ${MATERIAL_UNIFORMS.OPACITY};
out vec4 outColor;

void main() {
    vec2 centered = gl_PointCoord - vec2(${POINTS_MATERIAL_VALUES.POINT_COORD_CENTER}, ${POINTS_MATERIAL_VALUES.POINT_COORD_CENTER});
    float dist    = length(centered);

    if (dist > ${POINTS_MATERIAL_VALUES.POINT_COORD_RADIUS}) {
        discard;
    }

    outColor = vec4(v_color, ${MATERIAL_UNIFORMS.OPACITY});
}
`
});

// core/exception-messages/points-material.js
var POINTS_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "`PointsMaterial` expects an options object (plain object).",
  COLOR_TYPE: "`PointsMaterial.setColor` expects a number[] or `Float32Array`.",
  COLOR_LENGTH: "`PointsMaterial.setColor` expects exactly 3 components [red, green, blue].",
  POINT_SIZE_TYPE: "`PointsMaterial.setPointSize` expects a finite number.",
  POINT_SIZE_RANGE: "`PointsMaterial.setPointSize` expects a positive size.",
  VERTEX_COLORS_TYPE: "`PointsMaterial.setUseVertexColors` expects a boolean."
});

// core/material/points-material.js
var PointsMaterial = class extends Material {
  /**
   * Current RGB color stored as Float32Array([red, green, blue]).
   *
   * @type {Float32Array}
   * @private
   */
  #color = new Float32Array(MATERIAL_DEFAULT_COLOR);
  /**
   * Point size in pixels.
   *
   * @type {number}
   * @private
   */
  #pointSize = POINTS_MATERIAL_DEFAULTS.POINT_SIZE;
  /**
   * Flag controlling vertex color usage.
   *
   * @type {boolean}
   * @private
   */
  #useVertexColors = POINTS_MATERIAL_DEFAULTS.USE_VERTEX_COLORS;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context used to compile shaders.
   * @param {PointsMaterialOptions} [options]     - Material options.
   * @throws {TypeError}                            When inputs are invalid.
   * @throws {RangeError}                           When numeric inputs are out of range.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const sources = POINTS_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    super(webglContext, shaderProgram, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
    try {
      this.#initialize(options);
    } catch (error) {
      shaderProgram.dispose();
      throw error;
    }
  }
  /**
   * Applies per-object uniforms.
   *
   * @param {Float32Array} matrix4 - Transformation matrix passed as `u_matrix`.
   */
  apply(matrix4) {
    const shaderProgram = this.shaderProgram;
    const uniforms = MATERIAL_UNIFORMS;
    const pointUniforms = POINTS_MATERIAL_UNIFORMS;
    const floatFlags = MATERIAL_BOOLEAN_FLOATS;
    shaderProgram.setMatrix4(uniforms.MATRIX, matrix4);
    shaderProgram.setVector3(uniforms.COLOR, this.#color);
    shaderProgram.setFloat(pointUniforms.POINT_SIZE, this.#pointSize);
    shaderProgram.setFloat(pointUniforms.USE_VERTEX_COLOR, this.#useVertexColors ? floatFlags.TRUE : floatFlags.FALSE);
    shaderProgram.setFloat(uniforms.OPACITY, this.opacity);
  }
  /**
   * Sets the RGB color.
   *
   * @param {Float32Array | number[]} color - [red, green, blue] in [0..1] range.
   * @throws {TypeError}                      When color is invalid.
   */
  setColor(color) {
    if (!Array.isArray(color) && !(color instanceof Float32Array)) {
      throw new TypeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.COLOR_TYPE);
    }
    if (color.length !== MATH_LAYOUT.VECTOR3_ELEMENT_COUNT) {
      throw new TypeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.COLOR_LENGTH);
    }
    this.#color.set(color);
  }
  /**
   * Sets point size in pixels.
   *
   * @param {number} size - Point size (> 0).
   * @throws {TypeError}    When size is not a finite number.
   * @throws {RangeError}   When size is not positive.
   */
  setPointSize(size) {
    if (typeof size !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(size)) {
      throw new TypeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.POINT_SIZE_TYPE);
    }
    if (size <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.POINT_SIZE_RANGE);
    }
    this.#pointSize = size;
  }
  /**
   * Enables or disables vertex colors.
   *
   * @param {boolean} enabled - When true, uses vertex colors.
   * @throws {TypeError}        When enabled is not a boolean.
   */
  setUseVertexColors(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(POINTS_MATERIAL_EXCEPTION_MESSAGES.VERTEX_COLORS_TYPE);
    }
    this.#useVertexColors = enabled;
  }
  /**
   * @returns {Float32Array}
   */
  get color() {
    return this.#color;
  }
  /**
   * @returns {number}
   */
  get pointSize() {
    return this.#pointSize;
  }
  /**
   * @returns {boolean}
   */
  get useVertexColors() {
    return this.#useVertexColors;
  }
  /**
   * Applies the initial settings after the shader program has been created.
   *
   * @param {PointsMaterialOptions} options - Initial material settings.
   * @private
   */
  #initialize(options) {
    const {
      color,
      pointSize = POINTS_MATERIAL_DEFAULTS.POINT_SIZE,
      useVertexColors = POINTS_MATERIAL_DEFAULTS.USE_VERTEX_COLORS
    } = options;
    if (color !== void 0) {
      this.setColor(color);
    }
    this.setPointSize(pointSize);
    this.setUseVertexColors(useVertexColors);
  }
};

// core/constants/mtl-standard-material.js
var MTL_STANDARD_MATERIAL_DEFAULTS = Object.freeze({
  EMISSIVE_COLOR: Object.freeze([0, 0, 0]),
  OPTICAL_DENSITY: 1,
  BUMP_MULTIPLIER: 1,
  DISPLACEMENT_SCALE: 0.1,
  UV_OFFSET: Object.freeze([0, 0]),
  UV_SCALE: Object.freeze([1, 1]),
  DIFFUSE_TEXTURE_UNIT: 0,
  AMBIENT_TEXTURE_UNIT: 1,
  SPECULAR_TEXTURE_UNIT: 2,
  ALPHA_TEXTURE_UNIT: 3,
  BUMP_TEXTURE_UNIT: 4,
  DISPLACEMENT_TEXTURE_UNIT: 5,
  REFLECTION_TEXTURE_UNIT: 6
});
var MTL_STANDARD_MATERIAL_UNIFORMS = Object.freeze({
  DIFFUSE_MAP: "u_diffuseMap",
  AMBIENT_MAP: "u_ambientMap",
  SPECULAR_MAP: "u_specularMap",
  ALPHA_MAP: "u_alphaMap",
  BUMP_MAP: "u_bumpMap",
  DISPLACEMENT_MAP: "u_displacementMap",
  REFLECTION_MAP: "u_reflectionMap",
  AMBIENT_COLOR: "u_ambientColor",
  EMISSIVE_COLOR: "u_emissiveColor",
  SPECULAR_ENABLED: "u_useSpecular",
  OPTICAL_DENSITY: "u_opticalDensity",
  BUMP_MULTIPLIER: "u_bumpMultiplier",
  DISPLACEMENT_SCALE: "u_displacementScale",
  DIFFUSE_UV_OFFSET: "u_diffuseUvOffset",
  DIFFUSE_UV_SCALE: "u_diffuseUvScale",
  AMBIENT_UV_OFFSET: "u_ambientUvOffset",
  AMBIENT_UV_SCALE: "u_ambientUvScale",
  SPECULAR_UV_OFFSET: "u_specularUvOffset",
  SPECULAR_UV_SCALE: "u_specularUvScale",
  ALPHA_UV_OFFSET: "u_alphaUvOffset",
  ALPHA_UV_SCALE: "u_alphaUvScale",
  BUMP_UV_OFFSET: "u_bumpUvOffset",
  BUMP_UV_SCALE: "u_bumpUvScale",
  DISPLACEMENT_UV_OFFSET: "u_displacementUvOffset",
  DISPLACEMENT_UV_SCALE: "u_displacementUvScale",
  REFLECTION_UV_OFFSET: "u_reflectionUvOffset",
  REFLECTION_UV_SCALE: "u_reflectionUvScale",
  USE_DIFFUSE_MAP: "u_useDiffuseMap",
  USE_AMBIENT_MAP: "u_useAmbientMap",
  USE_SPECULAR_MAP: "u_useSpecularMap",
  USE_ALPHA_MAP: "u_useAlphaMap",
  USE_BUMP_MAP: "u_useBumpMap",
  USE_DISPLACEMENT_MAP: "u_useDisplacementMap",
  USE_REFLECTION_MAP: "u_useReflectionMap"
});
var MTL_STANDARD_MATERIAL_SHADERS = Object.freeze({
  VERTEX: `
#version 300 es
precision mediump float;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.POSITION_LOCATION}) in vec3 a_position;
layout(location = ${DIRECTIONAL_LIGHT_MATERIAL_ATTRIBUTES.NORMAL_LOCATION}) in vec3 a_normal;
layout(location = ${MATERIAL_ATTRIBUTES.UV}) in vec2 a_uv;
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX};
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_MATRIX};
uniform mat4 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_DISPLACEMENT_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_SCALE};
out vec3 v_worldPosition;
out vec3 v_normal;
out vec2 v_uv;

void main() {
    vec2 disp_uv = (a_uv * ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_SCALE}) + ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_OFFSET};
    float displacement = 0.0;

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_DISPLACEMENT_MAP} > 0.5) {
        displacement = texture(${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_MAP}, disp_uv).r * ${MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_SCALE};
    }

    vec3 displaced_position = a_position + (a_normal * displacement);
    gl_Position             = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.FINAL_MATRIX} * vec4(displaced_position, 1.0);
    v_worldPosition         = (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_MATRIX} * vec4(displaced_position, 1.0)).xyz;
    v_normal                = (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.WORLD_INVERSE_TRANSPOSE_MATRIX} * vec4(a_normal, 0.0)).xyz;
    v_uv                    = a_uv;
}
`,
  FRAGMENT: `
#version 300 es
precision mediump float;
in vec3 v_worldPosition;
in vec3 v_normal;
in vec2 v_uv;
uniform vec3 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR};
uniform vec3 ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_COLOR};
uniform vec3 ${MATERIAL_UNIFORMS.SPECULAR_COLOR};
uniform vec3 ${MTL_STANDARD_MATERIAL_UNIFORMS.EMISSIVE_COLOR};
uniform vec3 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION};
uniform vec3 ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.CAMERA_POSITION};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED};
uniform float ${MATERIAL_UNIFORMS.SPECULAR_STRENGTH};
uniform float ${MATERIAL_UNIFORMS.SHININESS};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_ENABLED};
uniform float ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.OPTICAL_DENSITY};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_MULTIPLIER};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_MAP};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_MAP};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_MAP};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_MAP};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_MAP};
uniform sampler2D ${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_MAP};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_SCALE};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_OFFSET};
uniform vec2 ${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_SCALE};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_DIFFUSE_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_AMBIENT_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_SPECULAR_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_ALPHA_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_BUMP_MAP};
uniform float ${MTL_STANDARD_MATERIAL_UNIFORMS.USE_REFLECTION_MAP};
out vec4 outColor;

vec2 apply_uv(vec2 base_uv, vec2 offset, vec2 scale) {
    return (base_uv * scale) + offset;
}

vec3 compute_bump_normal(vec3 normal, vec2 uv) {
    vec3 tangent_normal = texture(${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_MAP}, uv).xyz * 2.0 - 1.0;
    tangent_normal.xy  *= ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_MULTIPLIER};
    tangent_normal      = normalize(tangent_normal);

    vec3 dp1       = dFdx(v_worldPosition);
    vec3 dp2       = dFdy(v_worldPosition);
    vec2 duv1      = dFdx(uv);
    vec2 duv2      = dFdy(uv);
    vec3 tangent   = normalize(dp1 * duv2.y - dp2 * duv1.y);
    vec3 bitangent = normalize(-dp1 * duv2.x + dp2 * duv1.x);

    mat3 tbn = mat3(tangent, bitangent, normal);
    return normalize(tbn * tangent_normal);
}

vec2 compute_reflection_uv(vec3 normal, vec3 view_dir) {
    vec3 reflect_dir = reflect(-view_dir, normal);
    float uv_scale   = 2.0 * sqrt(
          reflect_dir.x * reflect_dir.x
        + reflect_dir.y * reflect_dir.y
        + (reflect_dir.z + 1.0) * (reflect_dir.z + 1.0)
    );

    return (reflect_dir.xy / uv_scale) + vec2(0.5, 0.5);
}

void main() {
    vec3 diffuse_color     = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.COLOR};
    vec3 diffuse_map_color = vec3(1.0);

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_DIFFUSE_MAP} > 0.5) {
        vec2 diff_uv      = apply_uv(v_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_SCALE});
        diffuse_map_color = texture(${MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_MAP}, diff_uv).rgb;
        diffuse_color    *= diffuse_map_color;
    }

    float alpha = ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.OPACITY};

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_ALPHA_MAP} > 0.5) {
        vec2 alpha_uv = apply_uv(v_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_SCALE});
        alpha        *= texture(${MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_MAP}, alpha_uv).r;
    }

    if (${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHTING_ENABLED} <= ${DIRECTIONAL_LIGHT_MATERIAL_LIGHTING.LIGHTING_ENABLED_THRESHOLD}) {
        vec3 unlit_color = diffuse_color;

        if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_DIFFUSE_MAP} > 0.5) {
            unlit_color = diffuse_map_color;
        }

        vec3 rgb = unlit_color + ${MTL_STANDARD_MATERIAL_UNIFORMS.EMISSIVE_COLOR};
        outColor = vec4(rgb, alpha);
        return;
    }

    vec3 normal         = normalize(v_normal);
    vec3 view_dir       = normalize(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.CAMERA_POSITION} - v_worldPosition);
    vec3 ambient_tint   = ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_COLOR};
    vec3 specular_color = ${MATERIAL_UNIFORMS.SPECULAR_COLOR};

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_BUMP_MAP} > 0.5) {
        vec2 bump_uv = apply_uv(v_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_SCALE});
        normal = compute_bump_normal(normal, bump_uv);
    }

    if (!gl_FrontFacing) {
        normal = -normal;
    }

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_AMBIENT_MAP} > 0.5) {
        vec2 amb_uv   = apply_uv(v_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_SCALE});
        ambient_tint *= texture(${MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_MAP}, amb_uv).rgb;
    }

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_SPECULAR_MAP} > 0.5) {
        vec2 spec_uv    = apply_uv(v_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_SCALE});
        specular_color *= texture(${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_MAP}, spec_uv).rgb;
    }

    float specular_intensity = 0.0;
    vec3 light_direction     = normalize(${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.LIGHT_DIRECTION});
    float diffuse_intensity  = max(dot(normal, light_direction), 0.0);

    vec3 ambient = diffuse_color * ambient_tint * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.AMBIENT_STRENGTH};
    vec3 diffuse = diffuse_color * (diffuse_intensity * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH});

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_ENABLED} > 0.5 && diffuse_intensity > 0.0) {
        vec3 reflection_direction = reflect(-light_direction, normal);
        float specular_base       = max(dot(view_dir, reflection_direction), 0.0);
        specular_intensity        = pow(specular_base, ${MATERIAL_UNIFORMS.SHININESS});
    }

    vec3 specular = specular_color
        * (specular_intensity * ${MATERIAL_UNIFORMS.SPECULAR_STRENGTH}
        * ${DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS.DIRECTIONAL_STRENGTH});

    vec3 emissive = ${MTL_STANDARD_MATERIAL_UNIFORMS.EMISSIVE_COLOR};
    vec3 rgb      = ambient + diffuse + specular + emissive;

    if (${MTL_STANDARD_MATERIAL_UNIFORMS.USE_REFLECTION_MAP} > 0.5) {
        vec2 refl_uv        = compute_reflection_uv(normal, view_dir);
        vec2 refl_uv_scaled = apply_uv(refl_uv, ${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_OFFSET}, ${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_SCALE});
        vec3 refl_color     = texture(${MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_MAP}, refl_uv_scaled).rgb;
        float refl_strength = clamp(${MTL_STANDARD_MATERIAL_UNIFORMS.OPTICAL_DENSITY} - 1.0, 0.0, 1.0);
        rgb                 = mix(rgb, refl_color, refl_strength);
    }

    outColor = vec4(rgb, alpha);
}
`
});
var MTL_STANDARD_MATERIAL_MAP_INDEXES = Object.freeze({
  DIFFUSE: 0,
  AMBIENT: 1,
  SPECULAR: 2,
  ALPHA: 3,
  BUMP: 4,
  DISPLACEMENT: 5,
  REFLECTION: 6
});
var MTL_STANDARD_MATERIAL_MAPS = Object.freeze([
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setDiffuseMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.DIFFUSE_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.DIFFUSE_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_DIFFUSE_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setAmbientMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.AMBIENT_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.AMBIENT_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_AMBIENT_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setSpecularMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.SPECULAR_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.SPECULAR_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_SPECULAR_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setAlphaMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.ALPHA_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.ALPHA_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_ALPHA_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setBumpMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.BUMP_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.BUMP_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_BUMP_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setDisplacementMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.DISPLACEMENT_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.DISPLACEMENT_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_DISPLACEMENT_MAP
  }),
  Object.freeze({
    CONTEXT: "`MtlStandardMaterial.setReflectionMap`",
    TEXTURE_UNIT: MTL_STANDARD_MATERIAL_DEFAULTS.REFLECTION_TEXTURE_UNIT,
    SAMPLER: MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_MAP,
    UV_OFFSET: MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_OFFSET,
    UV_SCALE: MTL_STANDARD_MATERIAL_UNIFORMS.REFLECTION_UV_SCALE,
    ENABLED: MTL_STANDARD_MATERIAL_UNIFORMS.USE_REFLECTION_MAP
  })
]);
var MTL_STANDARD_MATERIAL_CONTEXTS = Object.freeze({
  AMBIENT_COLOR: "`MtlStandardMaterial.setAmbientColor`",
  SPECULAR_COLOR: "`MtlStandardMaterial.setSpecularColor`",
  EMISSIVE_COLOR: "`MtlStandardMaterial.setEmissiveColor`",
  UV_OFFSET: " options.uvOffset",
  UV_SCALE: " options.uvScale"
});

// core/exception-messages/mtl-standard-material.js
var MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES = Object.freeze({
  OPTIONS_OBJECT: "`MtlStandardMaterial` expects an options object (plain object).",
  SHININESS_TYPE: "`MtlStandardMaterial.setShininess` expects a finite number.",
  SPECULAR_STRENGTH_TYPE: "`MtlStandardMaterial.setSpecularStrength` expects a finite number.",
  SPECULAR_ENABLED_TYPE: "`MtlStandardMaterial.setSpecularEnabled` expects a boolean.",
  OPTICAL_DENSITY_TYPE: "`MtlStandardMaterial.setOpticalDensity` expects a finite number.",
  BUMP_MULTIPLIER_TYPE: "`MtlStandardMaterial.setBumpMultiplier` expects a finite number.",
  DISPLACEMENT_SCALE_TYPE: "`MtlStandardMaterial.setDisplacementScale` expects a finite number.",
  EXPECTS_TEXTURE_SUFFIX: " expects texture as Texture2D.",
  EXPECTS_OPTIONS_OBJECT_SUFFIX: " expects options as a plain object.",
  EXPECTS_TEXTURE_UNIT_INDEX_SUFFIX: " expects options.textureUnitIndex as a non-negative integer.",
  EXPECTS_VECTOR2_TYPE_SUFFIX: " expects a number[] or Float32Array.",
  EXPECTS_VECTOR2_COMPONENTS_SUFFIX: " expects exactly 2 components.",
  EXPECTS_VECTOR3_COMPONENTS_SUFFIX: " expects exactly 3 components."
});

// core/material/mtl-standard-material.js
var MtlStandardMaterial = class _MtlStandardMaterial extends DirectionalLightMaterial {
  /**
   * Placeholder texture shared by map slots until a texture is assigned.
   * External map textures remain owned by the caller.
   *
   * @type {Texture2D}
   * @private
   */
  #fallbackTexture;
  /**
   * Per-instance texture references, UV buffers and map usage flags.
   * The descriptors are shared, but mutable map state is never shared.
   *
   * @type {Object[]}
   * @private
   */
  #maps;
  /**
   * Ambient color.
   *
   * @type {Float32Array}
   * @private
   */
  #ambientColor = new Float32Array(MATERIAL_DEFAULT_COLOR);
  /**
   * Specular color.
   *
   * @type {Float32Array}
   * @private
   */
  #specularColor = new Float32Array(MATERIAL_DEFAULT_COLOR);
  /**
   * Emissive color.
   *
   * @type {Float32Array}
   * @private
   */
  #emissiveColor = new Float32Array(MTL_STANDARD_MATERIAL_DEFAULTS.EMISSIVE_COLOR);
  /**
   * Shininess exponent.
   *
   * @type {number}
   * @private
   */
  #shininess = MATERIAL_SPECULAR_DEFAULTS.SHININESS;
  /**
   * Specular strength multiplier.
   *
   * @type {number}
   * @private
   */
  #specularStrength = MATERIAL_SPECULAR_DEFAULTS.STRENGTH;
  /**
   * Flag, controlling the specular lighting.
   *
   * @type {boolean}
   * @private
   */
  #specularEnabled = true;
  /**
   * Optical density value.
   *
   * @type {number}
   * @private
   */
  #opticalDensity = MTL_STANDARD_MATERIAL_DEFAULTS.OPTICAL_DENSITY;
  /**
   * Bump multiplier.
   *
   * @type {number}
   * @private
   */
  #bumpMultiplier = MTL_STANDARD_MATERIAL_DEFAULTS.BUMP_MULTIPLIER;
  /**
   * Displacement scale factor.
   *
   * @type {number}
   * @private
   */
  #displacementScale = MTL_STANDARD_MATERIAL_DEFAULTS.DISPLACEMENT_SCALE;
  /**
   * Creates a material with its own program and fallback texture.
   *
   * @param {WebGL2RenderingContext} webglContext  - WebGL2 rendering context.
   * @param {MtlStandardMaterialOptions} [options] - Material settings.
   */
  constructor(webglContext, options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.OPTIONS_OBJECT);
    }
    const { diffuseColor, lightDirection, ambientStrength } = options;
    const sources = MTL_STANDARD_MATERIAL_SHADERS;
    const shaderProgram = new ShaderProgram(webglContext, sources.VERTEX, sources.FRAGMENT);
    const lightOptions = {
      color: diffuseColor || MATERIAL_DEFAULT_COLOR,
      lightDirection,
      ambientStrength
    };
    super(webglContext, shaderProgram, lightOptions, {
      ownsShaderProgram: MATERIAL_DEFAULTS.OWNS_GENERATED_SHADER_PROGRAM
    });
    try {
      this.#initialize(webglContext, options);
    } catch (error) {
      this.#fallbackTexture?.dispose();
      super.dispose();
      throw error;
    }
  }
  /**
   * Uploads the material-specific uniforms in the existing order.
   *
   * @param {Float32Array} worldMatrix    - World matrix.
   * @param {Float32Array} cameraPosition - Camera position.
   * @protected
   */
  applyAdditionalUniforms(worldMatrix, cameraPosition) {
    const shaderProgram = this.shaderProgram;
    const uniforms = DIRECTIONAL_LIGHT_MATERIAL_UNIFORMS;
    shaderProgram.setMatrix4(uniforms.WORLD_MATRIX, worldMatrix);
    shaderProgram.setVector3(uniforms.CAMERA_POSITION, cameraPosition);
    this.#applyShadingUniforms(shaderProgram);
    this.#applySurfaceUniforms(shaderProgram);
    this.#applyUvTransforms(shaderProgram);
    this.#applyMapFlags(shaderProgram);
    this.#applyTextures(shaderProgram);
  }
  /**
   * Sets the ambient color.
   *
   * @param {Float32Array | number[]} color - RGB color in [0..1] range.
   */
  setAmbientColor(color) {
    _MtlStandardMaterial.#assertVector3(MTL_STANDARD_MATERIAL_CONTEXTS.AMBIENT_COLOR, color);
    this.#ambientColor.set(color);
  }
  /**
   * Sets the specular color.
   *
   * @param {Float32Array | number[]} color - RGB color in [0..1] range.
   */
  setSpecularColor(color) {
    _MtlStandardMaterial.#assertVector3(MTL_STANDARD_MATERIAL_CONTEXTS.SPECULAR_COLOR, color);
    this.#specularColor.set(color);
  }
  /**
   * Sets the emissive color.
   *
   * @param {Float32Array | number[]} color - RGB color in [0..1] range.
   */
  setEmissiveColor(color) {
    _MtlStandardMaterial.#assertVector3(MTL_STANDARD_MATERIAL_CONTEXTS.EMISSIVE_COLOR, color);
    this.#emissiveColor.set(color);
  }
  /**
   * Sets the shininess exponent.
   *
   * @param {number} value - Shininess exponent.
   */
  setShininess(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.SHININESS_TYPE);
    }
    this.#shininess = value;
  }
  /**
   * Sets the specular strength multiplier.
   *
   * @param {number} value - Specular strength.
   */
  setSpecularStrength(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.SPECULAR_STRENGTH_TYPE);
    }
    this.#specularStrength = value;
  }
  /**
   * Enables or disables specular term.
   *
   * @param {boolean} enabled - Specular usage flag.
   */
  setSpecularEnabled(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.SPECULAR_ENABLED_TYPE);
    }
    this.#specularEnabled = enabled;
  }
  /**
   * Sets optical density value.
   *
   * @param {number} value - Optical density.
   */
  setOpticalDensity(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.OPTICAL_DENSITY_TYPE);
    }
    this.#opticalDensity = value;
  }
  /**
   * Sets bump multiplier value.
   *
   * @param {number} value - Bump multiplier.
   */
  setBumpMultiplier(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.BUMP_MULTIPLIER_TYPE);
    }
    this.#bumpMultiplier = value;
  }
  /**
   * Sets displacement scale.
   *
   * @param {number} value - Displacement scale factor.
   */
  setDisplacementScale(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      throw new TypeError(MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.DISPLACEMENT_SCALE_TYPE);
    }
    this.#displacementScale = value;
  }
  /**
   * Sets a diffuse texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Diffuse texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setDiffuseMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.DIFFUSE, texture, options);
  }
  /**
   * Sets an ambient texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Ambient texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setAmbientMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.AMBIENT, texture, options);
  }
  /**
   * Sets a specular texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Specular texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setSpecularMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.SPECULAR, texture, options);
  }
  /**
   * Sets an alpha texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Alpha texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setAlphaMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.ALPHA, texture, options);
  }
  /**
   * Sets a bump texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Bump texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setBumpMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.BUMP, texture, options);
  }
  /**
   * Sets a displacement texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Displacement texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setDisplacementMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.DISPLACEMENT, texture, options);
  }
  /**
   * Sets a reflection texture and its UV-transform.
   *
   * @param {Texture2D} texture                       - Reflection texture.
   * @param {MtlStandardMaterialMapOptions} [options] - Map options.
   */
  setReflectionMap(texture, options = {}) {
    this.#setMap(MTL_STANDARD_MATERIAL_MAP_INDEXES.REFLECTION, texture, options);
  }
  /**
   * Releases the fallback texture and program, leaving external maps intact.
   */
  dispose() {
    if (this.isDisposed) {
      return;
    }
    this.#fallbackTexture.dispose();
    super.dispose();
  }
  /**
   * Allocates per-map state and applies the initial shading options.
   *
   * @param {WebGL2RenderingContext} webglContext - Texture allocation context.
   * @param {MtlStandardMaterialOptions} options  - Initial material settings.
   * @private
   */
  #initialize(webglContext, options) {
    this.#fallbackTexture = new Texture2D(webglContext);
    this.#maps = MTL_STANDARD_MATERIAL_MAPS.map((descriptor) => ({
      descriptor,
      texture: this.#fallbackTexture,
      textureUnitIndex: descriptor.TEXTURE_UNIT,
      uvOffset: new Float32Array(MTL_STANDARD_MATERIAL_DEFAULTS.UV_OFFSET),
      uvScale: new Float32Array(MTL_STANDARD_MATERIAL_DEFAULTS.UV_SCALE),
      enabled: false
    }));
    this.#applyOptions(options);
  }
  /**
   * Applies initial colors and optional specular settings.
   *
   * @param {MtlStandardMaterialOptions} options - Initial material settings.
   * @private
   */
  #applyOptions(options) {
    const { ambientColor, specularColor, emissiveColor, shininess, specularStrength, opticalDensity } = options;
    this.setAmbientColor(ambientColor || MATERIAL_DEFAULT_COLOR);
    this.setSpecularColor(specularColor || MATERIAL_DEFAULT_COLOR);
    this.setEmissiveColor(emissiveColor || MTL_STANDARD_MATERIAL_DEFAULTS.EMISSIVE_COLOR);
    if (shininess !== void 0) {
      this.setShininess(shininess);
    }
    if (specularStrength !== void 0) {
      this.setSpecularStrength(specularStrength);
    }
    if (opticalDensity !== void 0) {
      this.setOpticalDensity(opticalDensity);
    }
  }
  /**
   * Uploads colors and specular settings without creating temporary buffers.
   *
   * @param {ShaderProgram} shaderProgram - Active material program.
   * @private
   */
  #applyShadingUniforms(shaderProgram) {
    const uniforms = MTL_STANDARD_MATERIAL_UNIFORMS;
    const sharedUniforms = MATERIAL_UNIFORMS;
    const floatFlags = MATERIAL_BOOLEAN_FLOATS;
    shaderProgram.setVector3(uniforms.AMBIENT_COLOR, this.#ambientColor);
    shaderProgram.setVector3(sharedUniforms.SPECULAR_COLOR, this.#specularColor);
    shaderProgram.setVector3(uniforms.EMISSIVE_COLOR, this.#emissiveColor);
    shaderProgram.setFloat(sharedUniforms.SPECULAR_STRENGTH, this.#specularStrength);
    shaderProgram.setFloat(sharedUniforms.SHININESS, this.#shininess);
    shaderProgram.setFloat(uniforms.SPECULAR_ENABLED, this.#specularEnabled ? floatFlags.TRUE : floatFlags.FALSE);
  }
  /**
   * Uploads optical and surface detail settings.
   *
   * @param {ShaderProgram} shaderProgram - Active material program.
   * @private
   */
  #applySurfaceUniforms(shaderProgram) {
    const uniforms = MTL_STANDARD_MATERIAL_UNIFORMS;
    shaderProgram.setFloat(uniforms.OPTICAL_DENSITY, this.#opticalDensity);
    shaderProgram.setFloat(uniforms.BUMP_MULTIPLIER, this.#bumpMultiplier);
    shaderProgram.setFloat(uniforms.DISPLACEMENT_SCALE, this.#displacementScale);
  }
  /**
   * Uploads each map's independent UV buffers.
   *
   * @param {ShaderProgram} shaderProgram - Active material program.
   * @private
   */
  #applyUvTransforms(shaderProgram) {
    for (const map of this.#maps) {
      shaderProgram.setVector2(map.descriptor.UV_OFFSET, map.uvOffset);
      shaderProgram.setVector2(map.descriptor.UV_SCALE, map.uvScale);
    }
  }
  /**
   * Uploads the enabled flag for every texture map.
   *
   * @param {ShaderProgram} shaderProgram - Active material program.
   * @private
   */
  #applyMapFlags(shaderProgram) {
    const floatFlags = MATERIAL_BOOLEAN_FLOATS;
    for (const map of this.#maps) {
      shaderProgram.setFloat(map.descriptor.ENABLED, map.enabled ? floatFlags.TRUE : floatFlags.FALSE);
    }
  }
  /**
   * Binds all map textures in their established sampler order.
   *
   * @param {ShaderProgram} shaderProgram - Active material program.
   * @private
   */
  #applyTextures(shaderProgram) {
    for (const map of this.#maps) {
      shaderProgram.setTexture2D(map.descriptor.SAMPLER, map.texture, map.textureUnitIndex);
    }
  }
  /**
   * Validates a replacement before changing any map state.
   * Omitted texture units preserve the slot's current assignment.
   *
   * @param {number} index                          - Map slot index.
   * @param {Texture2D} texture                     - Externally owned texture.
   * @param {MtlStandardMaterialMapOptions} options - Map settings.
   * @private
   */
  #setMap(index, texture, options) {
    const map = this.#maps[index];
    const context = map.descriptor.CONTEXT;
    if (!(texture instanceof Texture2D)) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_TEXTURE_SUFFIX);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_OPTIONS_OBJECT_SUFFIX);
    }
    const settings = _MtlStandardMaterial.#resolveMapOptions(context, options, map.textureUnitIndex);
    map.texture = texture;
    map.textureUnitIndex = settings.textureUnitIndex;
    map.enabled = true;
    map.uvOffset.set(settings.uvOffset);
    map.uvScale.set(settings.uvScale);
  }
  /**
   * Resolves a map's texture unit and UV transforms.
   *
   * @param {string} context                        - Method name for errors.
   * @param {MtlStandardMaterialMapOptions} options - Map settings.
   * @param {number} defaultTextureUnit             - Current texture unit.
   * @returns {MtlStandardMaterialMapOptions}       - Validated map settings.
   * @private
   */
  static #resolveMapOptions(context, options, defaultTextureUnit) {
    const {
      textureUnitIndex = defaultTextureUnit,
      uvOffset = MTL_STANDARD_MATERIAL_DEFAULTS.UV_OFFSET,
      uvScale = MTL_STANDARD_MATERIAL_DEFAULTS.UV_SCALE
    } = options;
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < MATERIAL_TEXTURE_UNITS.MIN) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_TEXTURE_UNIT_INDEX_SUFFIX);
    }
    const contexts = MTL_STANDARD_MATERIAL_CONTEXTS;
    _MtlStandardMaterial.#assertVector2(context + contexts.UV_OFFSET, uvOffset);
    _MtlStandardMaterial.#assertVector2(context + contexts.UV_SCALE, uvScale);
    return { textureUnitIndex, uvOffset, uvScale };
  }
  /**
   * Validates the `vector2` arrays.
   *
   * @param {string} context                - Error context.
   * @param {Float32Array | number[]} value - Vector to validate.
   * @returns {void}
   * @private
   */
  static #assertVector2(context, value) {
    if (!Array.isArray(value) && !(value instanceof Float32Array)) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_VECTOR2_TYPE_SUFFIX);
    }
    if (value.length !== MTL_STANDARD_MATERIAL_DEFAULTS.UV_OFFSET.length) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_VECTOR2_COMPONENTS_SUFFIX);
    }
  }
  /**
   * Validates the `vector3` arrays.
   *
   * @param {string} context                - Error context.
   * @param {Float32Array | number[]} value - Vector to validate.
   * @returns {void}
   * @private
   */
  static #assertVector3(context, value) {
    if (!Array.isArray(value) && !(value instanceof Float32Array)) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_VECTOR2_TYPE_SUFFIX);
    }
    if (value.length !== DIRECTIONAL_LIGHT_MATERIAL_VECTOR3_ELEMENT_COUNT) {
      throw new TypeError(context + MTL_STANDARD_MATERIAL_EXCEPTION_MESSAGES.EXPECTS_VECTOR3_COMPONENTS_SUFFIX);
    }
  }
};

// core/constants/controls.js
var CONTROLS_EVENTS = Object.freeze({
  POINTER_DOWN: "pointerdown",
  POINTER_MOVE: "pointermove",
  POINTER_UP: "pointerup",
  POINTER_CANCEL: "pointercancel",
  LOST_POINTER_CAPTURE: "lostpointercapture",
  CONTEXT_MENU: "contextmenu",
  WINDOW_BLUR: "blur"
});
var CONTROLS_POINTER = Object.freeze({
  ROTATION_RADIANS_PER_PIXEL: 5e-3,
  POINTER_ID_RESET: -1,
  ROTATE_POINTER_BUTTON: MATH_COMMON_VALUES.ZERO
});
var CONTROLS_DOM = Object.freeze({
  TOUCH_ACTION_NONE: "none"
});
var CONTROLS_LISTENER_METHODS = Object.freeze({
  ADD: "addEventListener",
  REMOVE: "removeEventListener"
});

// core/constants/orbit-controls.js
var ORBIT_CONTROLS_DEFAULTS = Object.freeze({
  TARGET_X: MATH_COMMON_VALUES.ZERO,
  TARGET_Y: MATH_COMMON_VALUES.ZERO,
  TARGET_Z: MATH_COMMON_VALUES.ZERO,
  DISTANCE: 6,
  MIN_DISTANCE: 0.1,
  MAX_DISTANCE: 1e3,
  AZIMUTH_RADIANS: 0.7,
  CAMERA_ROLL_RADIANS: MATH_COMMON_VALUES.ZERO,
  POLAR_RADIANS: -0.6,
  MIN_POLAR_RADIANS: -1.5,
  MAX_POLAR_RADIANS: 1.5,
  ROTATION_SPEED: MATH_COMMON_VALUES.UNIT,
  ZOOM_SPEED: MATH_COMMON_VALUES.UNIT,
  ROTATION_ENABLED: true
});
var ORBIT_CONTROLS_EVENTS = Object.freeze({
  ...CONTROLS_EVENTS,
  WHEEL: "wheel"
});
var ORBIT_CONTROLS_VALUES = Object.freeze({ WHEEL_DISTANCE_MULTIPLIER: 0.01 });
var ORBIT_CONTROLS_WHEEL_OPTIONS = Object.freeze({ passive: false });
var ORBIT_CONTROLS_ERRORS = Object.freeze({
  CAMERA_TYPE: "`OrbitControls` expects `camera` as a `Camera` derived-instance.",
  ELEMENT_TYPE: "`OrbitControls` expects `element` as an `HTMLElement`.",
  OPTIONS_TYPE: "`OrbitControls` expects `options` as a plain object.",
  TARGET_FINITE: "`OrbitControls` options: `targetX/Y/Z` must be finite.",
  DISTANCE_FINITE: "`OrbitControls` options: `distance/minDistance/maxDistance` must be finite.",
  ANGLE_FINITE: "`OrbitControls` options: angle values must be finite.",
  SET_TARGET_FINITE: "`OrbitControls.setTarget` expects finite `x/y/z` components.",
  POSITION_FINITE: "`OrbitControls.update` requires finite camera coordinates.",
  TARGET_TYPE: "`OrbitControls` options: `targetX/Y/Z` must be numbers.",
  DISTANCE_TYPE: "`OrbitControls` options: `distance/minDistance/maxDistance` must be numbers.",
  DISTANCE_POSITIVE: "`OrbitControls` options: `distance/minDistance/maxDistance` must be positive numbers.",
  DISTANCE_RANGE: "`OrbitControls` options: `minDistance` must be less or equal to `maxDistance`.",
  ANGLE_TYPE: "`OrbitControls` options: angle values must be numbers.",
  POLAR_RANGE: "`OrbitControls` options: `minPolarRadians` must be less or equal to `maxPolarRadians`.",
  ROTATION_SPEED: "`OrbitControls` options: `rotationSpeed` must be a positive number.",
  ZOOM_SPEED: "`OrbitControls` options: `zoomSpeed` must be a positive number.",
  SET_TARGET_TYPE: "`OrbitControls.setTarget` expects numeric `x/y/z` components.",
  SET_CAMERA_TYPE: "`OrbitControls.setCamera` expects a `Camera` derived-instance.",
  ROTATION_ENABLED_TYPE: "`OrbitControls.setRotationEnabled` expects a boolean."
});

// core/controls/touch-action-claims.js
var TouchActionClaims = class _TouchActionClaims {
  /**
   * Original inline style and active controller count for each element.
   *
   * @type {WeakMap<HTMLElement, {original: string, references: number}>}
   * @private
   */
  static #claims = /* @__PURE__ */ new WeakMap();
  /**
   * Saves the original style when the first controller attaches.
   *
   * @param {HTMLElement} element - Input element.
   */
  static acquire(element) {
    let claim = _TouchActionClaims.#claims.get(element);
    if (!claim) {
      claim = {
        original: element.style.touchAction,
        references: MATH_COMMON_VALUES.ZERO
      };
      element.style.touchAction = CONTROLS_DOM.TOUCH_ACTION_NONE;
      _TouchActionClaims.#claims.set(element, claim);
    }
    claim.references += MATH_COMMON_VALUES.UNIT;
  }
  /**
   * Releases one claim and restores the original style after the last release.
   *
   * @param {HTMLElement} element - Input element with an active claim.
   */
  static release(element) {
    const claim = _TouchActionClaims.#claims.get(element);
    claim.references -= MATH_COMMON_VALUES.UNIT;
    if (claim.references === MATH_COMMON_VALUES.ZERO) {
      element.style.touchAction = claim.original;
      _TouchActionClaims.#claims.delete(element);
    }
  }
};

// core/controls/orbit-controls.js
var OrbitControls = class _OrbitControls {
  /**
   * Controlled camera instance.
   *
   * @type {Camera}
   * @private
   */
  #camera;
  /**
   * DOM element that receives pointer/wheel input (usually the canvas).
   *
   * @type {HTMLElement}
   * @private
   */
  #element;
  /**
   * Orbit target (point in world space that the camera looks at).
   *
   * Direct changes are detected during update independently of the vector callback.
   *
   * @type {Vector3}
   * @private
   */
  #target;
  /**
   * Target X component used by the last successful camera update.
   *
   * @type {number}
   * @private
   */
  #lastTargetX = MATH_COMMON_VALUES.ZERO;
  /**
   * Target Y component used by the last successful camera update.
   *
   * @type {number}
   * @private
   */
  #lastTargetY = MATH_COMMON_VALUES.ZERO;
  /**
   * Target Z component used by the last successful camera update.
   *
   * @type {number}
   * @private
   */
  #lastTargetZ = MATH_COMMON_VALUES.ZERO;
  /**
   * Orbit distance from the target.
   *
   * @type {number}
   * @private
   */
  #distance;
  /**
   * Minimum orbit distance.
   *
   * @type {number}
   * @private
   */
  #minDistance;
  /**
   * Maximum orbit distance.
   *
   * @type {number}
   * @private
   */
  #maxDistance;
  /**
   * Azimuth angle (yaw) in radians.
   *
   * @type {number}
   * @private
   */
  #azimuthRadians;
  /**
   * Polar angle (pitch) in radians.
   *
   * @type {number}
   * @private
   */
  #polarRadians;
  /**
   * Minimum allowed polar angle (pitch) in radians.
   *
   * @type {number}
   * @private
   */
  #minPolarRadians;
  /**
   * Maximum allowed polar angle (pitch) in radians.
   *
   * @type {number}
   * @private
   */
  #maxPolarRadians;
  /**
   * Rotation speed multiplier.
   *
   * @type {number}
   * @private
   */
  #rotationSpeed;
  /**
   * Zoom speed multiplier.
   *
   * @type {number}
   * @private
   */
  #zoomSpeed;
  /**
   * Flag controlling whether rotation input is enabled.
   *
   * @type {boolean}
   * @private
   */
  #rotationEnabled = ORBIT_CONTROLS_DEFAULTS.ROTATION_ENABLED;
  /**
   * True when controls need to recompute camera transform.
   *
   * @type {boolean}
   * @private
   */
  #isDirty = true;
  /**
   * Prevents repeated disposal from releasing another controller's claim.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * Captured pointer id used during dragging.
   *
   * @type {number}
   * @private
   */
  #capturedPointerId = CONTROLS_POINTER.POINTER_ID_RESET;
  /**
   * Previous pointer X position in client pixels.
   *
   * @type {number}
   * @private
   */
  #previousPointerX = MATH_COMMON_VALUES.ZERO;
  /**
   * Previous pointer Y position in client pixels.
   *
   * @type {number}
   * @private
   */
  #previousPointerY = MATH_COMMON_VALUES.ZERO;
  /**
   * Cached pointerdown handler reference used for `removeEventListener`.
   *
   * @type {function(PointerEvent): void}
   * @private
   */
  #onPointerDown;
  /**
   * Cached pointermove handler reference used for `removeEventListener`.
   *
   * @type {function(PointerEvent): void}
   * @private
   */
  #onPointerMove;
  /**
   * Shared handler for pointer release, cancellation and loss of capture.
   *
   * @type {function(PointerEvent): void}
   * @private
   */
  #onPointerEnd;
  /**
   * Ends the current drag when the window loses focus.
   *
   * @type {function(): void}
   * @private
   */
  #onWindowBlur;
  /**
   * Cached wheel handler reference used for `removeEventListener`.
   *
   * @type {function(WheelEvent): void}
   * @private
   */
  #onWheel;
  /**
   * Cached contextmenu handler reference used for `removeEventListener`.
   *
   * @type {function(MouseEvent): void}
   * @private
   */
  #onContextMenu;
  /**
   * @param {Camera}      camera                         - Controlled camera instance.
   * @param {HTMLElement} element                        - DOM element that receives input (usually the canvas).
   * @param {Object}      [options]                      - Orbit options (plain object). All numeric options must be finite.
   * @param {number}      [options.targetX=0]            - Orbit target X component.
   * @param {number}      [options.targetY=0]            - Orbit target Y component.
   * @param {number}      [options.targetZ=0]            - Orbit target Z component.
   * @param {number}      [options.distance=6]           - Orbit distance from the target.
   * @param {number}      [options.minDistance=0.1]      - Minimum orbit distance.
   * @param {number}      [options.maxDistance=1000]     - Maximum orbit distance.
   * @param {number}      [options.azimuthRadians=0.7]   - Initial yaw angle in radians.
   * @param {number}      [options.polarRadians=-0.6]    - Initial pitch angle in radians.
   * @param {number}      [options.minPolarRadians=-1.5] - Minimum pitch angle in radians.
   * @param {number}      [options.maxPolarRadians=1.5]  - Maximum pitch angle in radians.
   * @param {number}      [options.rotationSpeed=1.0]    - Rotation speed multiplier.
   * @param {number}      [options.zoomSpeed=1.0]        - Zoom speed multiplier.
   * @throws {TypeError}  For invalid arguments or coordinate types.
   * @throws {RangeError} For non-finite numbers, invalid bounds or invalid speeds.
   */
  constructor(camera, element, options = {}) {
    const defaults = ORBIT_CONTROLS_DEFAULTS;
    const errors = ORBIT_CONTROLS_ERRORS;
    if (!(camera instanceof Camera)) {
      throw new TypeError(errors.CAMERA_TYPE);
    }
    if (!(element instanceof HTMLElement)) {
      throw new TypeError(errors.ELEMENT_TYPE);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(errors.OPTIONS_TYPE);
    }
    const {
      targetX = defaults.TARGET_X,
      targetY = defaults.TARGET_Y,
      targetZ = defaults.TARGET_Z,
      distance = defaults.DISTANCE,
      minDistance = defaults.MIN_DISTANCE,
      maxDistance = defaults.MAX_DISTANCE,
      azimuthRadians = defaults.AZIMUTH_RADIANS,
      polarRadians = defaults.POLAR_RADIANS,
      minPolarRadians = defaults.MIN_POLAR_RADIANS,
      maxPolarRadians = defaults.MAX_POLAR_RADIANS,
      rotationSpeed = defaults.ROTATION_SPEED,
      zoomSpeed = defaults.ZOOM_SPEED
    } = options;
    if (typeof targetX !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof targetY !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof targetZ !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.TARGET_TYPE);
    }
    if (typeof distance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof minDistance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof maxDistance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.DISTANCE_TYPE);
    }
    if (!Number.isFinite(targetX) || !Number.isFinite(targetY) || !Number.isFinite(targetZ)) {
      throw new RangeError(errors.TARGET_FINITE);
    }
    if (!Number.isFinite(distance) || !Number.isFinite(minDistance) || !Number.isFinite(maxDistance)) {
      throw new RangeError(errors.DISTANCE_FINITE);
    }
    if (distance <= MATH_COMMON_VALUES.ZERO || minDistance <= MATH_COMMON_VALUES.ZERO || maxDistance <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(errors.DISTANCE_POSITIVE);
    }
    if (minDistance > maxDistance) {
      throw new RangeError(errors.DISTANCE_RANGE);
    }
    if (typeof azimuthRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof polarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof minPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof maxPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.ANGLE_TYPE);
    }
    if (!Number.isFinite(azimuthRadians) || !Number.isFinite(polarRadians) || !Number.isFinite(minPolarRadians) || !Number.isFinite(maxPolarRadians)) {
      throw new RangeError(errors.ANGLE_FINITE);
    }
    if (minPolarRadians > maxPolarRadians) {
      throw new RangeError(errors.POLAR_RANGE);
    }
    if (!Number.isFinite(rotationSpeed) || rotationSpeed <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(errors.ROTATION_SPEED);
    }
    if (!Number.isFinite(zoomSpeed) || zoomSpeed <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(errors.ZOOM_SPEED);
    }
    this.#camera = camera;
    this.#element = element;
    this.#minDistance = minDistance;
    this.#maxDistance = maxDistance;
    this.#azimuthRadians = azimuthRadians;
    this.#minPolarRadians = minPolarRadians;
    this.#maxPolarRadians = maxPolarRadians;
    this.#rotationSpeed = rotationSpeed;
    this.#zoomSpeed = zoomSpeed;
    this.#target = new Vector3(targetX, targetY, targetZ);
    this.#distance = _OrbitControls.#clamp(distance, minDistance, maxDistance);
    this.#polarRadians = _OrbitControls.#clamp(polarRadians, minPolarRadians, maxPolarRadians);
    this.#onPointerDown = (event) => this.#handlePointerDown(event);
    this.#onPointerMove = (event) => this.#handlePointerMove(event);
    this.#onPointerEnd = (event) => this.#handlePointerEnd(event);
    this.#onWheel = (event) => this.#handleWheel(event);
    this.#onContextMenu = (event) => event.preventDefault();
    this.#onWindowBlur = () => this.#releasePointerCapture();
    TouchActionClaims.acquire(element);
    try {
      this.#updateEventListeners(CONTROLS_LISTENER_METHODS.ADD);
    } catch (error) {
      this.#releaseInput();
      throw error;
    }
  }
  /**
   * Orbit target (the point camera looks at).
   *
   * @returns {Vector3} - Mutable target vector. Its change callback is available to the caller.
   */
  get target() {
    return this.#target;
  }
  /**
   * Current orbit distance.
   *
   * @returns {number} - Distance value in world units.
   */
  get distance() {
    return this.#distance;
  }
  /**
   * Sets orbit target components.
   *
   * @param {number} x - Target X component.
   * @param {number} y - Target Y component.
   * @param {number} z - Target Z component.
   * @throws {TypeError}  For non-numeric components.
   * @throws {RangeError} For non-finite components.
   */
  setTarget(x, y, z) {
    if (typeof x !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof y !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof z !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(ORBIT_CONTROLS_ERRORS.SET_TARGET_TYPE);
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new RangeError(ORBIT_CONTROLS_ERRORS.SET_TARGET_FINITE);
    }
    this.#target.set(x, y, z);
    this.#markDirty();
  }
  /**
   * Replaces the controlled camera.
   *
   * @param {Camera} camera - New controlled camera instance.
   */
  setCamera(camera) {
    if (!(camera instanceof Camera)) {
      throw new TypeError(ORBIT_CONTROLS_ERRORS.SET_CAMERA_TYPE);
    }
    this.#camera = camera;
    this.#markDirty();
  }
  /**
   * Applies the current orbit state to the camera (position + rotation).
   *
   * @throws {RangeError} If the computed camera position is not finite.
   */
  update() {
    const targetX = this.#target.x;
    const targetY = this.#target.y;
    const targetZ = this.#target.z;
    if (!this.#isDirty && targetX === this.#lastTargetX && targetY === this.#lastTargetY && targetZ === this.#lastTargetZ) {
      return;
    }
    const distance = this.#distance;
    const azimuth = this.#azimuthRadians;
    const polar = this.#polarRadians;
    const cosPolar = Math.cos(polar);
    const sinPolar = Math.sin(polar);
    const sinAzimuth = Math.sin(azimuth);
    const cosAzimuth = Math.cos(azimuth);
    const cameraX = targetX + sinAzimuth * cosPolar * distance;
    const cameraY = targetY - sinPolar * distance;
    const cameraZ = targetZ + cosAzimuth * cosPolar * distance;
    const camera = this.#camera;
    if (!Number.isFinite(cameraX) || !Number.isFinite(cameraY) || !Number.isFinite(cameraZ)) {
      throw new RangeError(ORBIT_CONTROLS_ERRORS.POSITION_FINITE);
    }
    this.#isDirty = false;
    try {
      camera.position.set(cameraX, cameraY, cameraZ);
      camera.rotation.set(polar, azimuth, ORBIT_CONTROLS_DEFAULTS.CAMERA_ROLL_RADIANS);
    } catch (error) {
      this.#markDirty();
      throw error;
    }
    this.#lastTargetX = targetX;
    this.#lastTargetY = targetY;
    this.#lastTargetZ = targetZ;
  }
  /**
   * Sets orbit distance (useful for UI sliders).
   *
   * @param {number} distance - New distance value.
   */
  setDistance(distance) {
    if (!Number.isFinite(distance)) {
      return;
    }
    this.#distance = _OrbitControls.#clamp(distance, this.#minDistance, this.#maxDistance);
    this.#markDirty();
  }
  /**
   * Enables or disables the pointer-driven rotation.
   *
   * @param {boolean} enabled - Whether the rotation input is enabled.
   * @returns {void}
   * @throws {TypeError} When the enabled flag is invalid.
   */
  setRotationEnabled(enabled) {
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(ORBIT_CONTROLS_ERRORS.ROTATION_ENABLED_TYPE);
    }
    this.#rotationEnabled = enabled;
    if (!enabled) {
      this.#releasePointerCapture();
    }
  }
  /**
   * Returns the current state of the pointer-driven camera rotation input.
   *
   * @returns {boolean} - True if the rotation input is enabled, otherwise false.
   */
  isRotationEnabled() {
    return this.#rotationEnabled;
  }
  /**
   * Removes input listeners and releases any active pointer capture.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    this.#isDisposed = true;
    this.#releaseInput();
  }
  /**
   * Releases input resources after disposal or incomplete registration.
   *
   * @private
   */
  #releaseInput() {
    try {
      this.#updateEventListeners(CONTROLS_LISTENER_METHODS.REMOVE);
      this.#releasePointerCapture();
    } finally {
      TouchActionClaims.release(this.#element);
    }
  }
  /**
   * Registers or removes the same handlers with the same wheel options.
   *
   * @param {string} method - EventTarget listener method.
   * @private
   */
  #updateEventListeners(method) {
    const events = ORBIT_CONTROLS_EVENTS;
    const wheelOptions = ORBIT_CONTROLS_WHEEL_OPTIONS;
    const element = this.#element;
    window[method](events.POINTER_MOVE, this.#onPointerMove);
    window[method](events.POINTER_UP, this.#onPointerEnd);
    window[method](events.POINTER_CANCEL, this.#onPointerEnd);
    window[method](events.WINDOW_BLUR, this.#onWindowBlur);
    element[method](events.POINTER_DOWN, this.#onPointerDown);
    element[method](events.LOST_POINTER_CAPTURE, this.#onPointerEnd);
    element[method](events.WHEEL, this.#onWheel, wheelOptions);
    element[method](events.CONTEXT_MENU, this.#onContextMenu);
  }
  /**
   * @private
   */
  #markDirty() {
    this.#isDirty = true;
  }
  /**
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerDown(event) {
    if (!this.#rotationEnabled) {
      return;
    }
    if (event.button !== CONTROLS_POINTER.ROTATE_POINTER_BUTTON) {
      return;
    }
    if (this.#capturedPointerId !== CONTROLS_POINTER.POINTER_ID_RESET) {
      return;
    }
    if (!Number.isFinite(event.pointerId) || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
      return;
    }
    this.#element.setPointerCapture(event.pointerId);
    this.#capturedPointerId = event.pointerId;
    this.#previousPointerX = event.clientX;
    this.#previousPointerY = event.clientY;
    event.preventDefault();
  }
  /**
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerMove(event) {
    if (!this.#rotationEnabled) {
      return;
    }
    if (event.pointerId !== this.#capturedPointerId) {
      return;
    }
    const { clientX, clientY } = event;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) {
      return;
    }
    const deltaX = clientX - this.#previousPointerX;
    const deltaY = clientY - this.#previousPointerY;
    const rotationStep = CONTROLS_POINTER.ROTATION_RADIANS_PER_PIXEL * this.#rotationSpeed;
    const azimuth = this.#azimuthRadians - deltaX * rotationStep;
    const polar = this.#polarRadians - deltaY * rotationStep;
    if (!Number.isFinite(azimuth) || !Number.isFinite(polar)) {
      return;
    }
    this.#previousPointerX = clientX;
    this.#previousPointerY = clientY;
    this.#azimuthRadians = azimuth;
    this.#polarRadians = _OrbitControls.#clamp(polar, this.#minPolarRadians, this.#maxPolarRadians);
    this.#markDirty();
    event.preventDefault();
  }
  /**
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerEnd(event) {
    if (event.pointerId !== this.#capturedPointerId) {
      return;
    }
    this.#releasePointerCapture();
    if (event.type === ORBIT_CONTROLS_EVENTS.POINTER_UP) {
      event.preventDefault();
    }
  }
  /**
   * Clears the active pointer before releasing capture to ignore nested capture loss events.
   *
   * @private
   */
  #releasePointerCapture() {
    const pointerId = this.#capturedPointerId;
    const resetId = CONTROLS_POINTER.POINTER_ID_RESET;
    this.#capturedPointerId = resetId;
    if (pointerId !== resetId && this.#element.hasPointerCapture(pointerId)) {
      this.#element.releasePointerCapture(pointerId);
    }
  }
  /**
   * @param {WheelEvent} event - Wheel event.
   * @private
   */
  #handleWheel(event) {
    const delta = event.deltaY;
    if (!Number.isFinite(delta)) {
      return;
    }
    const multiplier = ORBIT_CONTROLS_VALUES.WHEEL_DISTANCE_MULTIPLIER;
    const distanceDelta = delta * this.#zoomSpeed * multiplier;
    const nextDistance = this.#distance + distanceDelta;
    if (!Number.isFinite(nextDistance)) {
      return;
    }
    this.#distance = _OrbitControls.#clamp(nextDistance, this.#minDistance, this.#maxDistance);
    this.#markDirty();
    event.preventDefault();
  }
  /**
   * @param {number} value - Value to clamp.
   * @param {number} min   - Inclusive lower bound.
   * @param {number} max   - Inclusive upper bound.
   * @returns {number}     - Clamped value.
   * @private
   */
  static #clamp(value, min, max) {
    if (value < min) {
      return min;
    }
    if (value > max) {
      return max;
    }
    return value;
  }
};

// core/constants/keyboard-controls.js
var KEYBOARD_CONTROLS_CONFIG = Object.freeze({ DEFAULT_NAME: "KeyboardControls" });
var PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
  rotationContext: void 0,
  transformContext: void 0,
  isAzimuth: (value) => typeof value === ECMASCRIPT_TYPEOF_RESULTS.NUMBER
});
var KEYBOARD_CONTROLS_OPTION_FIELDS = Object.freeze({
  POSITIVE: Object.freeze([
    "rotationSpeed",
    "moveSpeed",
    "runSpeedMultiplier",
    "jumpSpeed",
    "gravity",
    "bobbingFrequencyWalk",
    "bobbingFrequencyRun"
  ]),
  NON_NEGATIVE: Object.freeze([
    "bobbingAmplitudeWalk",
    "bobbingAmplitudeRun",
    "bobbingPitchAmplitudeRadians"
  ])
});
var KEYBOARD_CONTROLS_OPTION_BOUND_RULES = Object.freeze([
  Object.freeze({
    fields: KEYBOARD_CONTROLS_OPTION_FIELDS.POSITIVE,
    allowZero: false
  }),
  Object.freeze({
    fields: KEYBOARD_CONTROLS_OPTION_FIELDS.NON_NEGATIVE,
    allowZero: true
  })
]);
var KEYBOARD_CONTROLS_LISTENER_METHODS = CONTROLS_LISTENER_METHODS;
var KEYBOARD_CONTROLS_HANDLER_NAMES = Object.freeze({
  POINTER_DOWN: "handlePointerDown",
  POINTER_MOVE: "handlePointerMove",
  POINTER_END: "handlePointerEnd",
  KEY_DOWN: "handleKeyDown",
  KEY_UP: "handleKeyUp"
});
var KEYBOARD_CONTROLS_DEFAULTS = Object.freeze({
  GROUND_Y: MATH_COMMON_VALUES.ZERO,
  AZIMUTH_RADIANS: MATH_COMMON_VALUES.ZERO,
  POLAR_RADIANS: -0.35,
  MIN_POLAR_RADIANS: -1.25,
  MAX_POLAR_RADIANS: 0.55,
  ROTATION_SPEED: MATH_COMMON_VALUES.UNIT,
  MOVE_SPEED: 3,
  RUN_SPEED_MULTIPLIER: 1.8,
  JUMP_SPEED: 4.2,
  GRAVITY_ACCELERATION: 9.8,
  BOBBING_AMPLITUDE_WALK: 0.05,
  BOBBING_AMPLITUDE_RUN: 0.09,
  BOBBING_FREQUENCY_WALK: 9,
  BOBBING_FREQUENCY_RUN: 13,
  BOBBING_PITCH_AMPLITUDE_RADIANS: 0.02
});
var KEYBOARD_CONTROLS_OPTION_DEFAULTS = Object.freeze({
  groundY: KEYBOARD_CONTROLS_DEFAULTS.GROUND_Y,
  azimuthRadians: KEYBOARD_CONTROLS_DEFAULTS.AZIMUTH_RADIANS,
  polarRadians: KEYBOARD_CONTROLS_DEFAULTS.POLAR_RADIANS,
  minPolarRadians: KEYBOARD_CONTROLS_DEFAULTS.MIN_POLAR_RADIANS,
  maxPolarRadians: KEYBOARD_CONTROLS_DEFAULTS.MAX_POLAR_RADIANS,
  rotationSpeed: KEYBOARD_CONTROLS_DEFAULTS.ROTATION_SPEED,
  moveSpeed: KEYBOARD_CONTROLS_DEFAULTS.MOVE_SPEED,
  runSpeedMultiplier: KEYBOARD_CONTROLS_DEFAULTS.RUN_SPEED_MULTIPLIER,
  jumpSpeed: KEYBOARD_CONTROLS_DEFAULTS.JUMP_SPEED,
  gravity: KEYBOARD_CONTROLS_DEFAULTS.GRAVITY_ACCELERATION,
  bobbingAmplitudeWalk: KEYBOARD_CONTROLS_DEFAULTS.BOBBING_AMPLITUDE_WALK,
  bobbingAmplitudeRun: KEYBOARD_CONTROLS_DEFAULTS.BOBBING_AMPLITUDE_RUN,
  bobbingFrequencyWalk: KEYBOARD_CONTROLS_DEFAULTS.BOBBING_FREQUENCY_WALK,
  bobbingFrequencyRun: KEYBOARD_CONTROLS_DEFAULTS.BOBBING_FREQUENCY_RUN,
  bobbingPitchAmplitudeRadians: KEYBOARD_CONTROLS_DEFAULTS.BOBBING_PITCH_AMPLITUDE_RADIANS
});
var KEYBOARD_CONTROLS_VALUES = Object.freeze({
  ...CONTROLS_POINTER,
  FORWARD_INPUT: MATH_COMMON_VALUES.UNIT,
  NONE: MATH_COMMON_VALUES.ZERO,
  DEFAULT_SPEED_SCALE: MATH_COMMON_VALUES.UNIT,
  BACKWARD_INPUT: -1,
  INPUT_EPSILON: 1e-4
});
var KEYBOARD_CONTROLS_ACTIONS = Object.freeze({
  FORWARD: "forward",
  BACKWARD: "backward",
  LEFT: "left",
  RIGHT: "right",
  RUN: "run",
  JUMP: "jump"
});
var KEYBOARD_CONTROLS_KEY_CODES = Object.freeze({
  FORWARD: "KeyW",
  BACKWARD: "KeyS",
  LEFT: "KeyA",
  RIGHT: "KeyD",
  RUN: "ShiftLeft",
  RUN_RIGHT: "ShiftRight",
  JUMP: "Space"
});
var KEYBOARD_CONTROLS_KEY_VALUES = Object.freeze({
  FORWARD: "w",
  BACKWARD: "s",
  LEFT: "a",
  RIGHT: "d",
  RUN: "shift",
  JUMP: " ",
  SPACEBAR: "spacebar"
});
var KEYBOARD_CONTROLS_CODE_TO_ACTION = Object.freeze({
  [KEYBOARD_CONTROLS_KEY_CODES.FORWARD]: KEYBOARD_CONTROLS_ACTIONS.FORWARD,
  [KEYBOARD_CONTROLS_KEY_CODES.BACKWARD]: KEYBOARD_CONTROLS_ACTIONS.BACKWARD,
  [KEYBOARD_CONTROLS_KEY_CODES.LEFT]: KEYBOARD_CONTROLS_ACTIONS.LEFT,
  [KEYBOARD_CONTROLS_KEY_CODES.RIGHT]: KEYBOARD_CONTROLS_ACTIONS.RIGHT,
  [KEYBOARD_CONTROLS_KEY_CODES.RUN]: KEYBOARD_CONTROLS_ACTIONS.RUN,
  [KEYBOARD_CONTROLS_KEY_CODES.RUN_RIGHT]: KEYBOARD_CONTROLS_ACTIONS.RUN,
  [KEYBOARD_CONTROLS_KEY_CODES.JUMP]: KEYBOARD_CONTROLS_ACTIONS.JUMP
});
var KEYBOARD_CONTROLS_KEY_TO_ACTION = Object.freeze({
  [KEYBOARD_CONTROLS_KEY_VALUES.FORWARD]: KEYBOARD_CONTROLS_ACTIONS.FORWARD,
  [KEYBOARD_CONTROLS_KEY_VALUES.BACKWARD]: KEYBOARD_CONTROLS_ACTIONS.BACKWARD,
  [KEYBOARD_CONTROLS_KEY_VALUES.LEFT]: KEYBOARD_CONTROLS_ACTIONS.LEFT,
  [KEYBOARD_CONTROLS_KEY_VALUES.RIGHT]: KEYBOARD_CONTROLS_ACTIONS.RIGHT,
  [KEYBOARD_CONTROLS_KEY_VALUES.RUN]: KEYBOARD_CONTROLS_ACTIONS.RUN,
  [KEYBOARD_CONTROLS_KEY_VALUES.JUMP]: KEYBOARD_CONTROLS_ACTIONS.JUMP,
  [KEYBOARD_CONTROLS_KEY_VALUES.SPACEBAR]: KEYBOARD_CONTROLS_ACTIONS.JUMP
});
var KEYBOARD_CONTROLS_EVENTS = Object.freeze({
  KEY_DOWN: "keydown",
  KEY_UP: "keyup",
  ...CONTROLS_EVENTS
});
var KEYBOARD_CONTROLS_DOM = Object.freeze({
  ...CONTROLS_DOM,
  INPUT: "INPUT",
  TEXTAREA: "TEXTAREA",
  SELECT: "SELECT"
});
var KEYBOARD_CONTROLS_ERRORS = Object.freeze({
  OPTIONS_TYPE: "`KeyboardControls` expects `options` as a plain object.",
  CAMERA_CONSTRUCTOR_TYPE: "`KeyboardControls` expects `cameraConstructor` as a function.",
  CONTROLS_NAME_TYPE: "`KeyboardControls` expects `controlsName` as a non-empty string.",
  BOBBING_MODE_TYPE: "`KeyboardControls` expects `bobbingMode` as an integer or null.",
  ABSTRACT_TRANSFORM: "`KeyboardControls.applyCameraTransform` must be implemented in a derived class.",
  PERSON_OPTIONS_TYPE: (name) => `\`${name}\` expects \`options\` as a plain object.`,
  CAMERA_TYPE: (name, cameraType) => `\`${name}\` expects \`camera\` as a \`${cameraType}\` instance.`,
  TARGET_TYPE: (name) => `\`${name}\` expects \`target\` as an \`Object3D\` instance.`,
  ELEMENT_TYPE: (name) => `\`${name}\` expects \`element\` as an \`HTMLElement\`.`,
  NUMBER_PAIR: (name, first, second) => `\`${name}\` expects \`${first}\` and \`${second}\` as numbers.`,
  NUMBER: (name, field) => `\`${name}\` expects \`${field}\` as a number.`,
  FINITE: (name, field) => `\`${name}\` expects \`${field}\` as a finite number.`,
  POSITIVE: (name, field) => `\`${name}\` expects \`${field}\` as a positive number.`,
  NON_NEGATIVE: (name, field) => `\`${name}\` expects \`${field}\` as a non-negative number.`,
  POLAR_RANGE: (name) => `\`${name}\` expects \`minPolarRadians\` to be <= \`maxPolarRadians\`.`,
  FINITE_DELTA: (name) => `\`${name}.update\` expects \`deltaSeconds\` as a finite number.`,
  NON_NEGATIVE_DELTA: (name) => `\`${name}.update\` expects \`deltaSeconds\` as a non-negative number.`,
  FINITE_MOVEMENT: (name) => `\`${name}.update\` cannot produce non-finite movement.`,
  ENABLED_TYPE: (name) => `\`${name}.setEnabled\` expects \`enabled\` as a boolean.`,
  DISPOSED: (name) => `\`${name}\` has been disposed.`,
  SET_CAMERA_TYPE: (name, cameraType) => `\`${name}.setCamera\` expects a \`${cameraType}\` instance.`,
  SET_TARGET_TYPE: (name) => `\`${name}.setTarget\` expects an \`Object3D\` instance.`,
  TARGET_ROTATION_TYPE: (name) => `\`${name}.updateTargetRotation\` expects \`target\` as an \`Object3D\` instance.`,
  TARGET_ROTATION_ANGLE: (name) => `\`${name}.updateTargetRotation\` expects \`azimuthRadians\` as a number.`,
  TRANSFORM_CAMERA_TYPE: (name, cameraType) => `\`${name}.applyCameraTransform\` expects \`camera\` as a \`${cameraType}\` instance.`,
  TRANSFORM_TARGET_TYPE: (name) => `\`${name}.applyCameraTransform\` expects \`target\` as an \`Object3D\` instance.`,
  POINTER_EVENT: (name, method) => `\`${name}.#${method}\` expects \`event\` as an object.`,
  KEY_EVENT: (name, method) => `\`${name}.#${method}\` expects \`event\` as an object.`,
  MOVEMENT_TYPE: (context) => `\`${context}\` expects \`movement\` as an object.`,
  MOVEMENT_COMPONENTS: (context) => `\`${context}\` expects \`movement.moveX\` and \`movement.moveZ\` as numbers.`,
  MOVEMENT_FLAG: (context) => `\`${context}\` expects \`movement.isMoving\` as a boolean.`,
  MOVEMENT_SPEED: (context) => `\`${context}\` expects \`movement.speed\` as a number.`,
  CAMERA_STATE_TYPE: (context) => `\`${context}\` expects \`cameraState\` as an object.`,
  CAMERA_STATE_ANGLES: (context) => `\`${context}\` expects \`cameraState.azimuthRadians\` and \`cameraState.polarRadians\` as numbers.`,
  CAMERA_STATE_BOBBING: (context) => `\`${context}\` expects \`cameraState.bobbingOffset\` and \`cameraState.bobbingPitch\` as numbers.`
});

// core/constants/keyboard-controls-symbols.js
var KEYBOARD_CONTROLS_SYMBOLS = Object.freeze({
  APPLY_TARGET_ROTATION: /* @__PURE__ */ Symbol(),
  APPLY_CAMERA_POSITION: /* @__PURE__ */ Symbol(),
  FRAME_VALIDATION: /* @__PURE__ */ Symbol()
});

// core/controls/keyboard-controls.js
var KeyboardControls = class _KeyboardControls {
  /**
   * Jump and gravity state shared by controllers of one target.
   *
   * @type {WeakMap<Object3D, KeyboardControlsMovementState>}
   * @private
   */
  static #sharedMovementStates = /* @__PURE__ */ new WeakMap();
  /**
   * Controlled camera instance.
   *
   * @type {Camera}
   * @private
   */
  #camera;
  /**
   * Scene target moved by keyboard input.
   *
   * @type {Object3D}
   * @private
   */
  #target;
  /**
   * DOM element that receives pointer input.
   *
   * @type {HTMLElement}
   * @private
   */
  #element;
  /**
   * Controls class name used in error messages.
   *
   * @type {string}
   * @private
   */
  #controlsName;
  /**
   * Expected camera constructor for instance validation.
   *
   * @type {Function}
   * @private
   */
  #cameraConstructor;
  /**
   * Camera mode that enables bobbing, or null when bobbing is unavailable.
   *
   * @type {number | null}
   * @private
   */
  #bobbingMode;
  /**
   * Error contexts and yaw validation shared by direct calls and frame updates.
   *
   * @type {KeyboardControlsFrameValidation}
   * @private
   */
  #frameValidation;
  /**
   * Immutable, validated movement and camera configuration.
   *
   * @type {KeyboardControlsOptions}
   * @private
   */
  #settings;
  /**
   * Current horizontal camera angle in radians.
   *
   * @type {number}
   * @private
   */
  #azimuthRadians;
  /**
   * Current vertical camera angle in radians.
   *
   * @type {number}
   * @private
   */
  #polarRadians;
  /**
   * Shared jump and gravity state for the controlled target.
   *
   * @type {KeyboardControlsMovementState}
   * @private
   */
  #movementState;
  /**
   * Current camera bobbing phase in radians.
   *
   * @type {number}
   * @private
   */
  #bobbingPhase = KEYBOARD_CONTROLS_VALUES.NONE;
  /**
   * Whether each directional or jump action is pressed.
   *
   * @type {Map<string, boolean>}
   * @private
   */
  #actionStates = /* @__PURE__ */ new Map();
  /**
   * Physical 'Shift' keys held for running, with a single fallback for key-only events.
   *
   * @type {Set<string>}
   * @private
   */
  #pressedRunKeys = /* @__PURE__ */ new Set();
  /**
   * Identifier of the currently captured pointer, or the reset value.
   *
   * @type {number}
   * @private
   */
  #capturedPointerId = KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
  /**
   * Previous horizontal pointer position in client pixels.
   *
   * @type {number}
   * @private
   */
  #previousPointerX = KEYBOARD_CONTROLS_VALUES.NONE;
  /**
   * Previous vertical pointer position in client pixels.
   *
   * @type {number}
   * @private
   */
  #previousPointerY = KEYBOARD_CONTROLS_VALUES.NONE;
  /**
   * Whether the controller currently accepts input events.
   *
   * @type {boolean}
   * @private
   */
  #isEnabled = true;
  /**
   * Event callbacks retained so they can be removed using the same references.
   *
   * @type {KeyboardControlsEventHandlers}
   * @private
   */
  #eventHandlers;
  /**
   * True after the controller is permanently disposed.
   *
   * @type {boolean}
   * @private
   */
  #isDisposed = false;
  /**
   * Creates shared controls with keyboard, pointer and movement state handling.
   *
   * @param {Camera} camera                              - Controlled camera.
   * @param {Object3D} target                            - Target object, that the camera follows.
   * @param {HTMLElement} element                        - DOM element, that receives pointer input.
   * @param {KeyboardControlsOptions} [options]          - Optional controls configuration.
   * @param {KeyboardControlsConstructorConfig} [config] - Configuration for derived controls.
   */
  constructor(camera, target, element, options = {}, config = {}) {
    const { cameraConstructor, controlsName, bobbingMode } = _KeyboardControls.#validateConstructorArguments(
      camera,
      target,
      element,
      options,
      config
    );
    this.#camera = camera;
    this.#target = target;
    this.#element = element;
    this.#controlsName = controlsName;
    this.#cameraConstructor = cameraConstructor;
    this.#bobbingMode = bobbingMode;
    this.#frameValidation = new.target[KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION] ?? Object.freeze({
      rotationContext: `${controlsName}.updateTargetRotation`,
      transformContext: `${controlsName}.applyCameraTransform`,
      isAzimuth: Number.isFinite
    });
    this.#configureOptions(options);
    this.#movementState = _KeyboardControls.#acquireMovementState(target, this.#settings.groundY);
    TouchActionClaims.acquire(element);
    this.#resetInputStates();
    this.#initializeEventHandlers();
    try {
      this.#addEventListeners();
    } catch (error) {
      this.#releaseSharedResources();
      throw error;
    }
  }
  /**
   * Updates the controlled camera and target based on input and time delta.
   *
   * @param {number} deltaSeconds - Time delta in seconds.
   */
  update(deltaSeconds) {
    this.#assertNotDisposed();
    if (!Number.isFinite(deltaSeconds)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.FINITE_DELTA(this.#controlsName));
    }
    if (deltaSeconds < KEYBOARD_CONTROLS_VALUES.NONE) {
      const message = KEYBOARD_CONTROLS_ERRORS.NON_NEGATIVE_DELTA(this.#controlsName);
      throw new RangeError(message);
    }
    const movement = this.#computeMovement(deltaSeconds);
    this.#applyMovement(movement, deltaSeconds);
    const cameraState = this.#computeCameraState(deltaSeconds, movement.isMoving);
    this.applyCameraTransform(movement, cameraState, this.#camera, this.#target);
  }
  /**
   * Enables or disables input listeners without destroying the controls.
   *
   * @param {boolean} enabled - True to enable input, false to disable.
   */
  setEnabled(enabled) {
    this.#assertNotDisposed();
    if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.ENABLED_TYPE(this.#controlsName));
    }
    if (this.#isEnabled === enabled) {
      return;
    }
    if (enabled) {
      this.#addEventListeners();
      this.#isEnabled = true;
      return;
    }
    this.#isEnabled = false;
    this.#releasePointerCapture();
    this.#removeEventListeners();
    this.#resetInputStates();
  }
  /**
   * Replaces the controlled camera.
   *
   * @param {Camera} camera - New controlled camera instance.
   */
  setCamera(camera) {
    this.#assertNotDisposed();
    if (!(camera instanceof this.#cameraConstructor)) {
      const message = KEYBOARD_CONTROLS_ERRORS.SET_CAMERA_TYPE(
        this.#controlsName,
        this.#cameraConstructor.name
      );
      throw new TypeError(message);
    }
    this.#camera = camera;
  }
  /**
   * Replaces the target object.
   *
   * @param {Object3D} target - New target object.
   */
  setTarget(target) {
    this.#assertNotDisposed();
    if (!(target instanceof Object3D)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.SET_TARGET_TYPE(this.#controlsName));
    }
    if (this.#target === target) {
      return;
    }
    _KeyboardControls.#releaseMovementState(this.#target);
    this.#movementState = _KeyboardControls.#acquireMovementState(target, this.#settings.groundY);
    this.#target = target;
  }
  /**
   * Disposes the controller by removing all event listeners.
   */
  dispose() {
    if (this.#isDisposed) {
      return;
    }
    this.#releasePointerCapture();
    this.#removeEventListeners();
    this.#resetInputStates();
    this.#releaseSharedResources();
    this.#isEnabled = false;
    this.#isDisposed = true;
  }
  /**
   * Updates target rotation based on movement and orientation.
   *
   * @param {Object3D} target       - Controlled target.
   * @param {MovementData} movement - Movement data.
   * @param {number} azimuthRadians - Current yaw angle in radians.
   */
  updateTargetRotation(target, movement, azimuthRadians) {
    const errors = KEYBOARD_CONTROLS_ERRORS;
    if (!(target instanceof Object3D)) {
      throw new TypeError(errors.TARGET_ROTATION_TYPE(this.#controlsName));
    }
    _KeyboardControls.assertMovementData(movement, this.#frameValidation.rotationContext);
    if (!this.#frameValidation.isAzimuth(azimuthRadians)) {
      throw new TypeError(errors.TARGET_ROTATION_ANGLE(this.#controlsName));
    }
    this[KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement, azimuthRadians);
  }
  /**
   * Leaves the target facing its current direction unless the view supplies a rotation (hook method pattern).
   *
   * @param {Object3D} target       - Controlled target.
   * @param {MovementData} movement - Validated movement data.
   * @param {number} azimuthRadians - Current yaw angle in radians.
   * @protected
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION]() {
  }
  /**
   * Applies camera transforms for the active camera type.
   *
   * @param {MovementData} movement   - Movement data.
   * @param {CameraState} cameraState - Derived camera state.
   * @param {Camera} camera           - Controlled camera.
   * @param {Object3D} target         - Controlled target.
   */
  applyCameraTransform(movement, cameraState, camera, target) {
    const errors = KEYBOARD_CONTROLS_ERRORS;
    const context = this.#frameValidation.transformContext;
    _KeyboardControls.assertMovementData(movement, context);
    _KeyboardControls.assertCameraState(cameraState, context);
    if (!(camera instanceof this.#cameraConstructor)) {
      const cameraName = this.#frameValidation.cameraName ?? this.#cameraConstructor.name;
      const message = errors.TRANSFORM_CAMERA_TYPE(this.#controlsName, cameraName);
      throw new TypeError(message);
    }
    if (!(target instanceof Object3D)) {
      throw new TypeError(errors.TRANSFORM_TARGET_TYPE(this.#controlsName));
    }
    this[KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target);
    camera.rotation.set(
      cameraState.polarRadians + cameraState.bobbingPitch,
      cameraState.azimuthRadians,
      MATH_COMMON_VALUES.ZERO
    );
  }
  /**
   * Positions the camera before its rotation is applied.
   *
   * @param {CameraState} cameraState - Validated angles and bobbing offsets.
   * @param {Camera} camera           - Controlled camera.
   * @param {Object3D} target         - Controlled target.
   * @throws {Error}                  - When the view does not implement camera positioning.
   * @abstract
   * @protected
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION]() {
    throw new Error(KEYBOARD_CONTROLS_ERRORS.ABSTRACT_TRANSFORM);
  }
  /**
   * Checks scene arguments before reading view-specific options.
   * The base constructor rechecks the supplied objects after any user-defined option getters have run.
   *
   * @param {Camera} camera                            - Controlled camera.
   * @param {Object3D} target                          - Controlled target.
   * @param {HTMLElement} element                      - Input element.
   * @param {KeyboardControlsOptions} options          - User configuration.
   * @param {KeyboardControlsConstructorConfig} config - Camera and controls settings.
   * @param {string} cameraName                        - Camera type used in view-specific diagnostics.
   * @throws {TypeError}                               - For invalid controller arguments.
   * @protected
   */
  static assertPersonArguments(camera, target, element, options, config, cameraName) {
    const { cameraConstructor, controlsName } = config;
    _KeyboardControls.#assertOptions(options, controlsName);
    _KeyboardControls.#assertSceneArguments(camera, target, element, cameraConstructor, controlsName, cameraName);
  }
  /**
   * Checks the options container before reading the configuration or any numeric fields.
   *
   * @param {KeyboardControlsOptions} options - User configuration.
   * @param {string} [controlsName]           - Person controller name for view-specific diagnostics.
   * @private
   */
  static #assertOptions(options, controlsName) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      const errors = KEYBOARD_CONTROLS_ERRORS;
      const message = controlsName === void 0 ? errors.OPTIONS_TYPE : errors.PERSON_OPTIONS_TYPE(controlsName);
      throw new TypeError(message);
    }
  }
  /**
   * Validates the controlled objects in the order used by all keyboard controllers.
   *
   * @param {Camera} camera              - Controlled camera.
   * @param {Object3D} target            - Controlled target.
   * @param {HTMLElement} element        - Input element.
   * @param {Function} cameraConstructor - Expected camera constructor.
   * @param {string} controlsName        - Error context.
   * @param {string} [cameraName]        - Camera name for the initial person controls check.
   * @private
   */
  static #assertSceneArguments(camera, target, element, cameraConstructor, controlsName, cameraName) {
    if (!(camera instanceof cameraConstructor)) {
      const message = KEYBOARD_CONTROLS_ERRORS.CAMERA_TYPE(
        controlsName,
        cameraName ?? cameraConstructor.name
      );
      throw new TypeError(message);
    }
    if (!(target instanceof Object3D)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.TARGET_TYPE(controlsName));
    }
    if (!(element instanceof HTMLElement)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.ELEMENT_TYPE(controlsName));
    }
  }
  /**
   * Validates constructor arguments before registering global event handlers.
   *
   * @param {Camera} camera                            - Controlled camera.
   * @param {Object3D} target                          - Target object.
   * @param {HTMLElement} element                      - Input element.
   * @param {KeyboardControlsOptions} options          - User configuration.
   * @param {KeyboardControlsConstructorConfig} config - Configuration for derived controls.
   * @returns {KeyboardControlsResolvedConfig}         - Validated camera and controls configuration.
   * @private
   */
  static #validateConstructorArguments(camera, target, element, options, config) {
    _KeyboardControls.#assertOptions(options);
    const {
      cameraConstructor = Camera,
      controlsName = KEYBOARD_CONTROLS_CONFIG.DEFAULT_NAME,
      bobbingMode = null
    } = config;
    if (typeof cameraConstructor !== ECMASCRIPT_TYPEOF_RESULTS.FUNCTION) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.CAMERA_CONSTRUCTOR_TYPE);
    }
    if (typeof controlsName !== ECMASCRIPT_TYPEOF_RESULTS.STRING || controlsName.length === MATH_COMMON_VALUES.ZERO) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.CONTROLS_NAME_TYPE);
    }
    _KeyboardControls.#assertSceneArguments(camera, target, element, cameraConstructor, controlsName);
    if (bobbingMode !== null && !Number.isInteger(bobbingMode)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.BOBBING_MODE_TYPE);
    }
    return {
      cameraConstructor,
      controlsName,
      bobbingMode
    };
  }
  /**
   * Applies defaults and validates the camera and movement configuration.
   *
   * @param {KeyboardControlsOptions} options - User configuration.
   * @private
   */
  #configureOptions(options) {
    const defaults = KEYBOARD_CONTROLS_OPTION_DEFAULTS;
    const resolved = {};
    for (const [optionName, defaultValue] of Object.entries(defaults)) {
      const optionValue = options[optionName];
      resolved[optionName] = optionValue === void 0 ? defaultValue : optionValue;
    }
    _KeyboardControls.#validateResolvedOptions(resolved, this.#controlsName);
    this.#settings = Object.freeze(resolved);
    this.#azimuthRadians = resolved.azimuthRadians;
    this.#polarRadians = _KeyboardControls.#clamp(
      resolved.polarRadians,
      resolved.minPolarRadians,
      resolved.maxPolarRadians
    );
  }
  /**
   * Keeps validation in one place while preserving the public error contract.
   *
   * @param {KeyboardControlsOptions} options - Options with defaults applied.
   * @param {string} controlsName             - Error context.
   * @private
   */
  static #validateResolvedOptions(options, controlsName) {
    const errors = KEYBOARD_CONTROLS_ERRORS;
    if (!Number.isFinite(options.groundY)) {
      throw new TypeError(errors.NUMBER(controlsName, "groundY"));
    }
    if (!Number.isFinite(options.azimuthRadians) || !Number.isFinite(options.polarRadians)) {
      throw new TypeError(errors.NUMBER_PAIR(controlsName, "azimuthRadians", "polarRadians"));
    }
    if (!Number.isFinite(options.minPolarRadians) || !Number.isFinite(options.maxPolarRadians)) {
      throw new TypeError(errors.NUMBER_PAIR(controlsName, "minPolarRadians", "maxPolarRadians"));
    }
    if (options.minPolarRadians > options.maxPolarRadians) {
      throw new RangeError(errors.POLAR_RANGE(controlsName));
    }
    const rules = KEYBOARD_CONTROLS_OPTION_BOUND_RULES;
    for (const { fields, allowZero } of rules) {
      _KeyboardControls.#validateBoundedOptions(options, fields, controlsName, allowZero);
    }
  }
  /**
   * Validates numeric option groups with a shared lower-bound rule.
   *
   * @param {KeyboardControlsOptions} options - Resolved options.
   * @param {string[]} fields                 - Names of numeric options.
   * @param {string} controlsName             - Error context.
   * @param {boolean} allowZero               - Whether zero is permitted.
   * @private
   */
  static #validateBoundedOptions(options, fields, controlsName, allowZero) {
    const errors = KEYBOARD_CONTROLS_ERRORS;
    for (const field of fields) {
      const value = options[field];
      const isOutOfRange = allowZero ? value < MATH_COMMON_VALUES.ZERO : value <= MATH_COMMON_VALUES.ZERO;
      if (!Number.isFinite(value) || isOutOfRange) {
        const message = allowZero ? errors.NON_NEGATIVE(controlsName, field) : errors.POSITIVE(controlsName, field);
        throw new RangeError(message);
      }
    }
  }
  /**
   * Reuses the same callback references for both event registration and removal.
   *
   * @private
   */
  #initializeEventHandlers() {
    this.#eventHandlers = Object.freeze({
      pointerDown: (event) => this.#handlePointerDown(event),
      pointerMove: (event) => this.#handlePointerMove(event),
      pointerEnd: (event) => this.#handlePointerEnd(event),
      lostPointerCapture: (event) => this.#handleLostPointerCapture(event),
      keyDown: (event) => this.#handleKeyDown(event),
      keyUp: (event) => this.#handleKeyUp(event),
      contextMenu: (event) => event.preventDefault(),
      blur: () => this.#handleBlur()
    });
  }
  /**
   * Releases pointer capture and clears held keys when the window loses focus.
   *
   * @private
   */
  #handleBlur() {
    this.#releasePointerCapture();
    this.#resetInputStates();
  }
  /**
   * Ensures a disposed controller cannot be reactivated.
   *
   * @private
   */
  #assertNotDisposed() {
    if (this.#isDisposed) {
      throw new Error(KEYBOARD_CONTROLS_ERRORS.DISPOSED(this.#controlsName));
    }
  }
  /**
   * Shares physics between controllers attached to the same target.
   *
   * @param {Object3D} target                 - Controlled target.
   * @param {number} groundY                  - Ground height.
   * @returns {KeyboardControlsMovementState} - Shared state.
   * @private
   */
  static #acquireMovementState(target, groundY) {
    let state = _KeyboardControls.#sharedMovementStates.get(target);
    if (!state) {
      state = {
        verticalVelocity: KEYBOARD_CONTROLS_VALUES.NONE,
        isGrounded: target.position.y <= groundY,
        references: KEYBOARD_CONTROLS_VALUES.NONE
      };
      _KeyboardControls.#sharedMovementStates.set(target, state);
    }
    state.references += MATH_COMMON_VALUES.UNIT;
    return state;
  }
  /**
   * Releases a shared movement state when a controller stops using its target.
   *
   * @param {Object3D} target - Target that is no longer controlled.
   * @private
   */
  static #releaseMovementState(target) {
    const state = _KeyboardControls.#sharedMovementStates.get(target);
    state.references -= MATH_COMMON_VALUES.UNIT;
    if (state.references === KEYBOARD_CONTROLS_VALUES.NONE) {
      _KeyboardControls.#sharedMovementStates.delete(target);
    }
  }
  /**
   * Ignores movement shortcuts while the user is editing text.
   *
   * @param {EventTarget | null} target - Keyboard event target.
   * @returns {boolean}                 - Whether the target accepts text input.
   * @private
   */
  static #isEditableTarget(target) {
    if (!target || typeof target !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      return false;
    }
    return target.isContentEditable === true || target.tagName === KEYBOARD_CONTROLS_DOM.INPUT || target.tagName === KEYBOARD_CONTROLS_DOM.TEXTAREA || target.tagName === KEYBOARD_CONTROLS_DOM.SELECT;
  }
  /**
   * True when the run action is currently held.
   *
   * @returns {boolean}
   * @private
   */
  get #isRunning() {
    return this.#pressedRunKeys.size > MATH_COMMON_VALUES.ZERO;
  }
  /**
   * Initializes or clears the state of every supported input action.
   *
   * @private
   */
  #resetInputStates() {
    this.#actionStates.clear();
    this.#pressedRunKeys.clear();
  }
  /**
   * Releases this controller's claims on the target and the input element.
   *
   * @private
   */
  #releaseSharedResources() {
    _KeyboardControls.#releaseMovementState(this.#target);
    TouchActionClaims.release(this.#element);
  }
  /**
   * Removes partially registered handlers if input registration fails.
   *
   * @private
   */
  #addEventListeners() {
    try {
      this.#updateEventListeners(KEYBOARD_CONTROLS_LISTENER_METHODS.ADD);
    } catch (error) {
      this.#removeEventListeners();
      throw error;
    }
  }
  /**
   * Removes input event listeners.
   *
   * @private
   */
  #removeEventListeners() {
    this.#updateEventListeners(KEYBOARD_CONTROLS_LISTENER_METHODS.REMOVE);
  }
  /**
   * Registers or removes exactly the same set of handlers.
   *
   * @param {string} method - `EventTarget` listener method.
   * @private
   */
  #updateEventListeners(method) {
    const events = KEYBOARD_CONTROLS_EVENTS;
    const element = this.#element;
    element[method](events.POINTER_DOWN, this.#eventHandlers.pointerDown);
    window[method](events.POINTER_MOVE, this.#eventHandlers.pointerMove);
    window[method](events.POINTER_UP, this.#eventHandlers.pointerEnd);
    window[method](events.POINTER_CANCEL, this.#eventHandlers.pointerEnd);
    element[method](events.LOST_POINTER_CAPTURE, this.#eventHandlers.lostPointerCapture);
    window[method](events.KEY_DOWN, this.#eventHandlers.keyDown);
    window[method](events.KEY_UP, this.#eventHandlers.keyUp);
    element[method](events.CONTEXT_MENU, this.#eventHandlers.contextMenu);
    window[method](events.WINDOW_BLUR, this.#eventHandlers.blur);
  }
  /**
   * Computes movement intent from the current action states.
   *
   * @param {number} deltaSeconds - Time delta in seconds.
   * @returns {MovementData}      - Movement offsets, activity and frame speed.
   * @private
   */
  #computeMovement(deltaSeconds) {
    const actions = KEYBOARD_CONTROLS_ACTIONS;
    const forwardInput = this.#getActionValue(actions.FORWARD, actions.BACKWARD);
    const rightInput = this.#getActionValue(actions.RIGHT, actions.LEFT);
    const inputLength = Math.hypot(forwardInput, rightInput);
    const isMoving = inputLength > KEYBOARD_CONTROLS_VALUES.INPUT_EPSILON;
    const speed = this.#getFrameMovementSpeed(deltaSeconds);
    if (!isMoving) {
      return {
        moveX: KEYBOARD_CONTROLS_VALUES.NONE,
        moveZ: KEYBOARD_CONTROLS_VALUES.NONE,
        isMoving,
        speed
      };
    }
    const { moveX, moveZ } = this.#computeWorldMovement(forwardInput, rightInput, inputLength, speed);
    return {
      moveX,
      moveZ,
      isMoving,
      speed
    };
  }
  /**
   * Returns frame distance, including the running multiplier when active.
   *
   * @param {number} deltaSeconds - Frame duration.
   * @returns {number}            - Frame movement distance.
   * @private
   */
  #getFrameMovementSpeed(deltaSeconds) {
    const speedScale = this.#isRunning ? this.#settings.runSpeedMultiplier : KEYBOARD_CONTROLS_VALUES.DEFAULT_SPEED_SCALE;
    const speed = this.#settings.moveSpeed * speedScale * deltaSeconds;
    if (!Number.isFinite(speed)) {
      const message = KEYBOARD_CONTROLS_ERRORS.FINITE_MOVEMENT(this.#controlsName);
      throw new RangeError(message);
    }
    return speed;
  }
  /**
   * Rotates normalized input from camera-local into world space.
   *
   * @param {number} forwardInput             - Forward movement intent.
   * @param {number} rightInput               - Lateral movement intent.
   * @param {number} inputLength              - Combined input length.
   * @param {number} speed                    - Distance to move this frame.
   * @returns {KeyboardControlsWorldMovement} - World movement offsets.
   * @private
   */
  #computeWorldMovement(forwardInput, rightInput, inputLength, speed) {
    const normalizedForward = forwardInput / inputLength;
    const normalizedRight = rightInput / inputLength;
    const yawSin = Math.sin(this.#azimuthRadians);
    const yawCos = Math.cos(this.#azimuthRadians);
    const forwardX = -yawSin;
    const forwardZ = -yawCos;
    const rightX = yawCos;
    const rightZ = -yawSin;
    return {
      moveX: (forwardX * normalizedForward + rightX * normalizedRight) * speed,
      moveZ: (forwardZ * normalizedForward + rightZ * normalizedRight) * speed
    };
  }
  /**
   * Applies movement and jump physics to the target.
   *
   * @param {MovementData} movement - Movement data.
   * @param {number} deltaSeconds   - Time delta in seconds.
   * @private
   */
  #applyMovement(movement, deltaSeconds) {
    _KeyboardControls.assertMovementData(movement, `${this.#controlsName}.#applyMovement`);
    this.#applyHorizontalMovement(movement);
    this.#applyVerticalMovement(deltaSeconds);
  }
  /**
   * Updates the target position and facing direction on the ground plane.
   *
   * @param {MovementData} movement - Movement data.
   * @private
   */
  #applyHorizontalMovement(movement) {
    const position = this.#target.position;
    position.x += movement.moveX;
    position.z += movement.moveZ;
    this.updateTargetRotation(this.#target, movement, this.#azimuthRadians);
  }
  /**
   * Aligns a grounded target with the floor before jumping or applying gravity.
   *
   * @param {number} deltaSeconds - Frame duration.
   * @private
   */
  #applyVerticalMovement(deltaSeconds) {
    const movementState = this.#movementState;
    const position = this.#target.position;
    const groundY = this.#settings.groundY;
    if (movementState.isGrounded) {
      if (position.y < groundY) {
        position.y = groundY;
      } else if (position.y > groundY) {
        movementState.isGrounded = false;
      }
    }
    const isJumpPressed = this.#actionStates.get(KEYBOARD_CONTROLS_ACTIONS.JUMP);
    if (isJumpPressed && movementState.isGrounded) {
      movementState.verticalVelocity = this.#settings.jumpSpeed;
      movementState.isGrounded = false;
    }
    if (!movementState.isGrounded) {
      this.#advanceVerticalMovement(deltaSeconds);
    }
  }
  /**
   * Integrates gravity and lands the shared target when it reaches the ground.
   *
   * @param {number} deltaSeconds - Frame duration.
   * @private
   */
  #advanceVerticalMovement(deltaSeconds) {
    const movementState = this.#movementState;
    const position = this.#target.position;
    movementState.verticalVelocity -= this.#settings.gravity * deltaSeconds;
    position.y += movementState.verticalVelocity * deltaSeconds;
    if (position.y <= this.#settings.groundY) {
      position.y = this.#settings.groundY;
      movementState.verticalVelocity = KEYBOARD_CONTROLS_VALUES.NONE;
      movementState.isGrounded = true;
    }
  }
  /**
   * Computes camera bobbing for the current frame.
   *
   * @param {number} deltaSeconds - Frame duration.
   * @param {boolean} isMoving    - True when the character moves.
   * @returns {CameraState}       - Current camera angles and bobbing offsets.
   * @private
   */
  #computeCameraState(deltaSeconds, isMoving) {
    const { bobbingOffset, bobbingPitch } = this.#computeBobbing(deltaSeconds, isMoving);
    return {
      azimuthRadians: this.#azimuthRadians,
      polarRadians: this.#polarRadians,
      bobbingOffset,
      bobbingPitch
    };
  }
  /**
   * Advances the bobbing phase only when the camera requests it.
   *
   * @param {number} deltaSeconds           - Frame duration.
   * @param {boolean} isMoving              - Whether any movement is active.
   * @returns {KeyboardControlsBobbingData} - Camera bobbing offsets.
   * @private
   */
  #computeBobbing(deltaSeconds, isMoving) {
    if (this.#bobbingMode === null || this.#camera.mode !== this.#bobbingMode || !isMoving) {
      this.#bobbingPhase = KEYBOARD_CONTROLS_VALUES.NONE;
      return {
        bobbingOffset: KEYBOARD_CONTROLS_VALUES.NONE,
        bobbingPitch: KEYBOARD_CONTROLS_VALUES.NONE
      };
    }
    const isRunning = this.#isRunning;
    const frequency = isRunning ? this.#settings.bobbingFrequencyRun : this.#settings.bobbingFrequencyWalk;
    const amplitude = isRunning ? this.#settings.bobbingAmplitudeRun : this.#settings.bobbingAmplitudeWalk;
    this.#bobbingPhase += frequency * deltaSeconds;
    const bobbingSin = Math.sin(this.#bobbingPhase);
    return {
      bobbingOffset: bobbingSin * amplitude,
      bobbingPitch: bobbingSin * this.#settings.bobbingPitchAmplitudeRadians
    };
  }
  /**
   * Returns a signed input value based on forward/backward action states.
   *
   * @param {string} positiveAction - Action mapped to `+1`.
   * @param {string} negativeAction - Action mapped to `-1`.
   * @returns {number}              - Input value in range [-1, 1].
   * @private
   */
  #getActionValue(positiveAction, negativeAction) {
    const positive = this.#actionStates.get(positiveAction) ? KEYBOARD_CONTROLS_VALUES.FORWARD_INPUT : KEYBOARD_CONTROLS_VALUES.NONE;
    const negative = this.#actionStates.get(negativeAction) ? KEYBOARD_CONTROLS_VALUES.BACKWARD_INPUT : KEYBOARD_CONTROLS_VALUES.NONE;
    return positive + negative;
  }
  /**
   * Begins a primary-button pointer drag.
   *
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerDown(event) {
    this.#assertPointerEvent(event, KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_DOWN);
    const primaryButton = KEYBOARD_CONTROLS_VALUES.ROTATE_POINTER_BUTTON;
    const isPrimaryButton = event.button === primaryButton;
    if (!isPrimaryButton || this.#hasActivePointer()) {
      return;
    }
    if (!_KeyboardControls.#hasValidPointerCoordinates(event)) {
      return;
    }
    this.#element.setPointerCapture(event.pointerId);
    this.#capturedPointerId = event.pointerId;
    this.#rememberPointerPosition(event);
    event.preventDefault();
  }
  /**
   * Applies pointer movement to yaw and pitch.
   *
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerMove(event) {
    this.#assertPointerEvent(event, KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_MOVE);
    if (!this.#isCapturedPointer(event.pointerId) || !_KeyboardControls.#hasValidPointerCoordinates(event)) {
      return;
    }
    const deltaX = event.clientX - this.#previousPointerX;
    const deltaY = event.clientY - this.#previousPointerY;
    this.#rememberPointerPosition(event);
    this.#applyPointerRotation(deltaX, deltaY);
    event.preventDefault();
  }
  /**
   * Ends a pointer drag for pointerup or pointercancel.
   *
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #handlePointerEnd(event) {
    this.#assertPointerEvent(event, KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_END);
    if (!this.#isCapturedPointer(event.pointerId)) {
      return;
    }
    this.#releasePointerCapture();
    event.preventDefault();
  }
  /**
   * Validates the shape expected from the DOM event handler.
   *
   * @param {PointerEvent} event - Pointer event.
   * @param {string} method      - Method name used in errors.
   * @private
   */
  #assertPointerEvent(event, method) {
    if (event === null || typeof event !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      const message = KEYBOARD_CONTROLS_ERRORS.POINTER_EVENT(
        this.#controlsName,
        method
      );
      throw new TypeError(message);
    }
  }
  /**
   * Checks that both pointer coordinates can be used for camera rotation.
   *
   * @param {PointerEvent} event - Pointer event.
   * @returns {boolean}          - Whether both client coordinates are finite.
   * @private
   */
  static #hasValidPointerCoordinates(event) {
    return Number.isFinite(event.clientX) && Number.isFinite(event.clientY);
  }
  /**
   * Stores pointer coordinates for calculating the next drag delta.
   *
   * @param {PointerEvent} event - Pointer event.
   * @private
   */
  #rememberPointerPosition(event) {
    this.#previousPointerX = event.clientX;
    this.#previousPointerY = event.clientY;
  }
  /**
   * Rotates the camera with the current pointer delta.
   *
   * @param {number} deltaX - Pointer movement along X.
   * @param {number} deltaY - Pointer movement along Y.
   * @private
   */
  #applyPointerRotation(deltaX, deltaY) {
    const rotationStep = KEYBOARD_CONTROLS_VALUES.ROTATION_RADIANS_PER_PIXEL * this.#settings.rotationSpeed;
    const nextPolarRadians = this.#polarRadians - deltaY * rotationStep;
    this.#azimuthRadians -= deltaX * rotationStep;
    this.#polarRadians = _KeyboardControls.#clamp(
      nextPolarRadians,
      this.#settings.minPolarRadians,
      this.#settings.maxPolarRadians
    );
  }
  /**
   * Checks whether the controls currently own a pointer drag.
   *
   * @returns {boolean} - True if any pointer drag is active.
   * @private
   */
  #hasActivePointer() {
    return this.#capturedPointerId !== KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
  }
  /**
   * Checks whether a pointer event belongs to the current drag.
   *
   * @param {number} pointerId - Candidate pointer identifier.
   * @returns {boolean}        - True if the id matches the active pointer.
   * @private
   */
  #isCapturedPointer(pointerId) {
    return this.#hasActivePointer() && pointerId === this.#capturedPointerId;
  }
  /**
   * Discards a pointer drag after the browser revokes pointer capture.
   *
   * @param {PointerEvent} event - Lost pointer capture event.
   * @private
   */
  #handleLostPointerCapture(event) {
    if (event.pointerId === this.#capturedPointerId) {
      this.#capturedPointerId = KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
    }
  }
  /**
   * Releases pointer capture if the pointer is still owned by this element.
   *
   * @private
   */
  #releasePointerCapture() {
    const pointerId = this.#capturedPointerId;
    this.#capturedPointerId = KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
    if (pointerId === KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET) {
      return;
    }
    if (this.#element.hasPointerCapture(pointerId)) {
      this.#element.releasePointerCapture(pointerId);
    }
  }
  /**
   * Processes a keyboard keydown event.
   *
   * @param {KeyboardEvent} event - Keyboard event.
   * @private
   */
  #handleKeyDown(event) {
    this.#handleKeyboardEvent(event, true, KEYBOARD_CONTROLS_HANDLER_NAMES.KEY_DOWN);
  }
  /**
   * Processes a keyboard keyup event.
   *
   * @param {KeyboardEvent} event - Keyboard event.
   * @private
   */
  #handleKeyUp(event) {
    this.#handleKeyboardEvent(event, false, KEYBOARD_CONTROLS_HANDLER_NAMES.KEY_UP);
  }
  /**
   * Updates the action map while letting text editors and browser shortcuts work.
   *
   * @param {KeyboardEvent} event - Keyboard event.
   * @param {boolean} isPressed   - Keydown if true, keyup otherwise.
   * @param {string} handlerName  - Error context.
   * @private
   */
  #handleKeyboardEvent(event, isPressed, handlerName) {
    if (event === null || typeof event !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
      const message = KEYBOARD_CONTROLS_ERRORS.KEY_EVENT(
        this.#controlsName,
        handlerName
      );
      throw new TypeError(message);
    }
    const isReservedInput = _KeyboardControls.#isEditableTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey;
    if (isPressed && isReservedInput) {
      return;
    }
    const action = _KeyboardControls.#mapEventToAction(event);
    if (action === null) {
      return;
    }
    action === KEYBOARD_CONTROLS_ACTIONS.RUN ? this.#updateRunKeys(event.code, isPressed) : this.#actionStates.set(action, isPressed);
    if (!isReservedInput) {
      event.preventDefault();
    }
  }
  /**
   * Tracks each Shift key once. An unidentified release clears the run state.
   *
   * @param {string | undefined} code - Physical key code when available.
   * @param {boolean} isPressed       - 'true' for keydown, 'false' for keyup.
   * @private
   */
  #updateRunKeys(code, isPressed) {
    const codes = KEYBOARD_CONTROLS_KEY_CODES;
    const fallback = KEYBOARD_CONTROLS_KEY_VALUES.RUN;
    const isPhysical = code === codes.RUN || code === codes.RUN_RIGHT;
    if (isPressed) {
      this.#pressedRunKeys.add(isPhysical ? code : fallback);
    } else if (isPhysical) {
      this.#pressedRunKeys.delete(code);
      this.#pressedRunKeys.delete(fallback);
    } else {
      this.#pressedRunKeys.clear();
    }
  }
  /**
   * Maps keyboard events to action constants.
   *
   * @param {KeyboardEvent} event - Keyboard event.
   * @returns {string | null}     - Action id or null if not mapped.
   * @private
   */
  static #mapEventToAction(event) {
    if (typeof event.code === ECMASCRIPT_TYPEOF_RESULTS.STRING && event.code.length > MATH_COMMON_VALUES.ZERO) {
      const mappedCode = _KeyboardControls.#mapCodeToAction(event.code);
      if (mappedCode !== null) {
        return mappedCode;
      }
    }
    if (typeof event.key === ECMASCRIPT_TYPEOF_RESULTS.STRING && event.key.length > MATH_COMMON_VALUES.ZERO) {
      return _KeyboardControls.#mapKeyToAction(event.key);
    }
    return null;
  }
  /**
   * Maps `KeyboardEvent.key` values to actions.
   *
   * @param {string} key      - Keyboard event key.
   * @returns {string | null} - Action or null for an unknown key.
   * @private
   */
  static #mapKeyToAction(key) {
    const actions = KEYBOARD_CONTROLS_KEY_TO_ACTION;
    const normalizedKey = key.toLowerCase();
    return Object.hasOwn(actions, normalizedKey) ? actions[normalizedKey] : null;
  }
  /**
   * Maps `KeyboardEvent.code` values to actions.
   *
   * @param {string} code     - Physical key identifier.
   * @returns {string | null} - Action or null for an unknown code.
   * @private
   */
  static #mapCodeToAction(code) {
    const actions = KEYBOARD_CONTROLS_CODE_TO_ACTION;
    return Object.hasOwn(actions, code) ? actions[code] : null;
  }
  /**
   * Clamps a numeric value to an inclusive range.
   *
   * @param {number} value - Value to clamp.
   * @param {number} min   - Inclusive lower bound.
   * @param {number} max   - Inclusive upper bound.
   * @returns {number}     - Clamped value.
   * @private
   */
  static #clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }
  /**
   * Validates the movement shape received by a concrete controls class.
   *
   * @param {unknown} movement - Candidate movement data.
   * @param {string} [context] - Error message context.
   * @returns {void}
   * @throws {TypeError}       - When `movement` does not match {@link MovementData}.
   */
  static assertMovementData(movement, context = "KeyboardControls.assertMovementData") {
    if (movement === null || typeof movement !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(movement)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.MOVEMENT_TYPE(context));
    }
    if (!Number.isFinite(movement.moveX) || !Number.isFinite(movement.moveZ)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.MOVEMENT_COMPONENTS(context));
    }
    if (typeof movement.isMoving !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.MOVEMENT_FLAG(context));
    }
    if (!Number.isFinite(movement.speed)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.MOVEMENT_SPEED(context));
    }
  }
  /**
   * Validates the camera state received by a concrete controls class.
   *
   * @param {unknown} cameraState - Candidate camera state.
   * @param {string} [context]    - Error message context.
   * @returns {void}
   * @throws {TypeError}          - When `cameraState` does not match {@link CameraState}.
   */
  static assertCameraState(cameraState, context = "KeyboardControls.assertCameraState") {
    if (cameraState === null || typeof cameraState !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(cameraState)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_TYPE(context));
    }
    if (!Number.isFinite(cameraState.azimuthRadians) || !Number.isFinite(cameraState.polarRadians)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_ANGLES(context));
    }
    if (!Number.isFinite(cameraState.bobbingOffset) || !Number.isFinite(cameraState.bobbingPitch)) {
      throw new TypeError(KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_BOBBING(context));
    }
  }
};

// core/constants/third-person-controls.js
var THIRD_PERSON_CONTROLS_DEFAULTS = Object.freeze({
  DISTANCE: 6,
  TARGET_HEIGHT: 1.4
});
var THIRD_PERSON_CONTROLS_NAMES = Object.freeze({
  CONTROLS: "ThirdPersonControls",
  CAMERA: "ThirdPersonCamera",
  DISTANCE: "distance",
  TARGET_HEIGHT: "targetHeight"
});
var THIRD_PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
  ...PERSON_CONTROLS_FRAME_VALIDATION,
  cameraName: THIRD_PERSON_CONTROLS_NAMES.CAMERA
});

// core/controls/third-person-controls.js
var ThirdPersonControls = class extends KeyboardControls {
  /**
   * Camera follow distance.
   *
   * @type {number}
   * @private
   */
  #distance;
  /**
   * Look-at height offset from the target.
   *
   * @type {number}
   * @private
   */
  #targetHeight;
  /**
   * Creates controls for the third-person view.
   *
   * @param {ThirdPersonCamera} camera                                       - Controlled third-person camera.
   * @param {Object3D} target                                                - Target object, that the camera follows.
   * @param {HTMLElement} element                                            - DOM element, that receives pointer input.
   * @param {(KeyboardControlsOptions|ThirdPersonControlsOptions)} [options] - Optional controls configuration.
   * @throws {TypeError}                                                     - For invalid inputs or option types.
   * @throws {RangeError}                                                    - For invalid option ranges.
   */
  constructor(camera, target, element, options = {}) {
    const defaults = THIRD_PERSON_CONTROLS_DEFAULTS;
    const names = THIRD_PERSON_CONTROLS_NAMES;
    const errors = KEYBOARD_CONTROLS_ERRORS;
    const config = {
      cameraConstructor: ThirdPersonCamera,
      controlsName: names.CONTROLS,
      bobbingMode: ThirdPersonCamera.Modes.BOBBING
    };
    KeyboardControls.assertPersonArguments(camera, target, element, options, config, names.CAMERA);
    const {
      distance = defaults.DISTANCE,
      targetHeight = defaults.TARGET_HEIGHT
    } = options;
    if (typeof distance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.NUMBER(names.CONTROLS, names.DISTANCE));
    }
    if (typeof targetHeight !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.NUMBER(names.CONTROLS, names.TARGET_HEIGHT));
    }
    if (!Number.isFinite(distance) || distance <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(errors.POSITIVE(names.CONTROLS, names.DISTANCE));
    }
    if (!Number.isFinite(targetHeight)) {
      throw new RangeError(errors.FINITE(names.CONTROLS, names.TARGET_HEIGHT));
    }
    super(camera, target, element, options, config);
    this.#distance = distance;
    this.#targetHeight = targetHeight;
  }
  /**
   * Validation rules for direct calls on person controls.
   *
   * @returns {KeyboardControlsFrameValidation} - Shared contexts and yaw check.
   * @protected
   */
  static get [KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION]() {
    return THIRD_PERSON_CONTROLS_FRAME_VALIDATION;
  }
  /**
   * Faces the direction of travel while preserving the previous yaw at rest.
   *
   * @param {Object3D} target       - Controlled target.
   * @param {MovementData} movement - Validated movement data.
   * @protected
   * @override
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement) {
    const { moveX, moveZ, isMoving } = movement;
    if (isMoving && (moveX !== MATH_COMMON_VALUES.ZERO || moveZ !== MATH_COMMON_VALUES.ZERO)) {
      target.rotation.y = Math.atan2(moveX, moveZ);
    }
  }
  /**
   * Orbits the camera around the target at the configured height and distance.
   *
   * @param {CameraState} cameraState  - Validated angles and bobbing offsets.
   * @param {ThirdPersonCamera} camera - Controlled camera.
   * @param {Object3D} target          - Controlled target.
   * @protected
   * @override
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target) {
    const targetPosition = target.position;
    const targetX = targetPosition.x;
    const targetY = targetPosition.y + this.#targetHeight;
    const targetZ = targetPosition.z;
    const cosPolar = Math.cos(cameraState.polarRadians);
    const sinPolar = Math.sin(cameraState.polarRadians);
    const sinAzimuth = Math.sin(cameraState.azimuthRadians);
    const cosAzimuth = Math.cos(cameraState.azimuthRadians);
    const cameraX = targetX + sinAzimuth * cosPolar * this.#distance;
    const cameraY = targetY - sinPolar * this.#distance + cameraState.bobbingOffset;
    const cameraZ = targetZ + cosAzimuth * cosPolar * this.#distance;
    camera.position.set(cameraX, cameraY, cameraZ);
  }
};

// core/constants/first-person-controls.js
var FIRST_PERSON_CONTROLS_DEFAULTS = Object.freeze({
  EYE_HEIGHT: 1.6,
  POLAR_RADIANS: MATH_COMMON_VALUES.ZERO,
  MIN_POLAR_RADIANS: -1.35,
  MAX_POLAR_RADIANS: 1.35
});
var FIRST_PERSON_CONTROLS_NAMES = Object.freeze({
  CONTROLS: "FirstPersonControls",
  CAMERA: "FirstPersonCamera",
  EYE_HEIGHT: "eyeHeight",
  POLAR_RADIANS: "polarRadians",
  MIN_POLAR_RADIANS: "minPolarRadians",
  MAX_POLAR_RADIANS: "maxPolarRadians"
});
var FIRST_PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
  ...PERSON_CONTROLS_FRAME_VALIDATION,
  cameraName: FIRST_PERSON_CONTROLS_NAMES.CAMERA
});

// core/controls/first-person-controls.js
var FirstPersonControls = class extends KeyboardControls {
  /**
   * Eye height above the target.
   *
   * @type {number}
   * @private
   */
  #eyeHeight;
  /**
   * Creates controls for the first-person view.
   *
   * @param {FirstPersonCamera} camera                                       - Controlled first-person camera.
   * @param {Object3D} target                                                - Target object, that the camera follows.
   * @param {HTMLElement} element                                            - DOM element, that receives pointer input.
   * @param {(KeyboardControlsOptions|FirstPersonControlsOptions)} [options] - Optional controls configuration.
   * @throws {TypeError}                                                     - For invalid inputs or option types.
   * @throws {RangeError}                                                    - For invalid option ranges.
   */
  constructor(camera, target, element, options = {}) {
    const defaults = FIRST_PERSON_CONTROLS_DEFAULTS;
    const names = FIRST_PERSON_CONTROLS_NAMES;
    const errors = KEYBOARD_CONTROLS_ERRORS;
    const config = {
      cameraConstructor: FirstPersonCamera,
      controlsName: names.CONTROLS,
      bobbingMode: FirstPersonCamera.Modes.BOBBING
    };
    KeyboardControls.assertPersonArguments(camera, target, element, options, config, names.CAMERA);
    const {
      eyeHeight = defaults.EYE_HEIGHT,
      polarRadians = defaults.POLAR_RADIANS,
      minPolarRadians = defaults.MIN_POLAR_RADIANS,
      maxPolarRadians = defaults.MAX_POLAR_RADIANS
    } = options;
    if (typeof eyeHeight !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.NUMBER(names.CONTROLS, names.EYE_HEIGHT));
    }
    if (typeof polarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(errors.NUMBER(names.CONTROLS, names.POLAR_RADIANS));
    }
    if (typeof minPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || typeof maxPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      const message = errors.NUMBER_PAIR(names.CONTROLS, names.MIN_POLAR_RADIANS, names.MAX_POLAR_RADIANS);
      throw new TypeError(message);
    }
    if (!Number.isFinite(eyeHeight) || eyeHeight <= MATH_COMMON_VALUES.ZERO) {
      throw new RangeError(errors.POSITIVE(names.CONTROLS, names.EYE_HEIGHT));
    }
    if (minPolarRadians > maxPolarRadians) {
      throw new RangeError(errors.POLAR_RANGE(names.CONTROLS));
    }
    const fields = KEYBOARD_CONTROLS_OPTION_DEFAULTS;
    const keyboardOptions = { polarRadians, minPolarRadians, maxPolarRadians };
    for (const field of Object.keys(options)) {
      if (Object.hasOwn(fields, field) && !Object.hasOwn(keyboardOptions, field)) {
        keyboardOptions[field] = options[field];
      }
    }
    super(camera, target, element, keyboardOptions, config);
    this.#eyeHeight = eyeHeight;
  }
  /**
   * Validation rules for direct calls on person controls.
   *
   * @returns {KeyboardControlsFrameValidation} - Shared contexts and yaw check.
   * @protected
   */
  static get [KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION]() {
    return FIRST_PERSON_CONTROLS_FRAME_VALIDATION;
  }
  /**
   * Faces the camera yaw even when the target is standing still.
   *
   * @param {Object3D} target       - Controlled target.
   * @param {MovementData} movement - Unused in the first-person view.
   * @param {number} azimuthRadians - Current yaw angle in radians.
   * @protected
   * @override
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement, azimuthRadians) {
    void movement;
    target.rotation.y = azimuthRadians;
  }
  /**
   * Places the camera at eye level with the current vertical bobbing offset.
   *
   * @param {CameraState} cameraState  - Validated angles and bobbing offsets.
   * @param {FirstPersonCamera} camera - Controlled camera.
   * @param {Object3D} target          - Controlled target.
   * @protected
   * @override
   */
  [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target) {
    const targetPosition = target.position;
    camera.position.set(
      targetPosition.x,
      targetPosition.y + this.#eyeHeight + cameraState.bobbingOffset,
      targetPosition.z
    );
  }
};

// core/loaders/obj-mtl/obj-geometry-builder.js
var POSITION_COMPONENT_COUNT = 3;
var UV_COMPONENT_COUNT = 2;
var NORMAL_COMPONENT_COUNT = 3;
var COLOR_COMPONENT_COUNT = 3;
var DEFAULT_UV = [0, 0];
var DEFAULT_NORMAL = [0, 0, 1];
var OBJ_INDEX_NOT_PROVIDED = -1;
var ZERO_VALUE = 0;
var FIRST_INDEX = 0;
var SECOND_INDEX = 1;
var THIRD_INDEX = 2;
var COMPONENT_INDEX_X = 0;
var COMPONENT_INDEX_Y = 1;
var COMPONENT_INDEX_Z = 2;
var VERTEX_KEY_SEPARATOR = "|";
var LOOP_INCREMENT = 1;
var LINE_MIN_VERTEX_COUNT = 2;
var ENTRY_TYPE_MESH = "mesh";
var ENTRY_TYPE_POINTS = "points";
var ENTRY_TYPE_LINE = "line";
var ERROR_WEBGL_CONTEXT_TYPE = "`ObjGeometryBuilder` expects a `WebGL2RenderingContext`.";
var ERROR_PARSED_DATA_TYPE = "`ObjGeometryBuilder.build` expects parsed OBJ data as an object.";
var ObjGeometryBuilder = class _ObjGeometryBuilder {
  /**
   * WebGL2 rendering context used to create the geometries.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @throws {TypeError} When `webglContext` is not a `WebGL2RenderingContext`.
   */
  constructor(webglContext) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE);
    }
    this.#webglContext = webglContext;
  }
  /**
   * Builds the geometry for parsed OBJ data.
   *
   * @param {ObjParsedData} parsedData - Parsed OBJ data.
   * @returns {ObjGeometryBuildResult} - Build result, which is containing the root node, mesh creation entries and created geometries.
   * @throws {TypeError} When `parsedData` is invalid.
   */
  build(parsedData) {
    if (parsedData === null || typeof parsedData !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(parsedData)) {
      throw new TypeError(ERROR_PARSED_DATA_TYPE);
    }
    const root = new Object3D();
    const entries = [];
    const geometries = [];
    for (const objectData of parsedData.objects) {
      const objectNode = new Object3D();
      root.add(objectNode);
      for (const groupData of objectData.groups) {
        const groupNode = new Object3D();
        objectNode.add(groupNode);
        for (const chunk of groupData.materialChunks) {
          if (chunk.triangles.length) {
            const geometryData = this.#buildGeometryForChunk(chunk, parsedData);
            const geometry = new CustomGeometry(this.#webglContext, geometryData);
            const usesVertexColors = Boolean(geometryData.colors);
            entries.push({
              entryType: ENTRY_TYPE_MESH,
              parent: groupNode,
              geometry,
              materialName: chunk.materialName,
              usesVertexColors
            });
            geometries.push(geometry);
          }
          if (chunk.points.length) {
            const geometry = this.#buildPointsGeometry(chunk, parsedData);
            entries.push({
              entryType: ENTRY_TYPE_POINTS,
              parent: groupNode,
              geometry,
              materialName: chunk.materialName,
              usesVertexColors: false
            });
            geometries.push(geometry);
          }
          if (chunk.lines.length) {
            const lineGeometries = this.#buildLineGeometries(chunk, parsedData);
            for (const geometry of lineGeometries) {
              entries.push({
                entryType: ENTRY_TYPE_LINE,
                parent: groupNode,
                geometry,
                materialName: chunk.materialName,
                usesVertexColors: false
              });
              geometries.push(geometry);
            }
          }
        }
      }
    }
    return {
      root,
      entries,
      geometries
    };
  }
  /**
   * Builds the geometry data for a material chunk.
   *
   * @param {ObjMaterialChunk} chunk   - Material chunk.
   * @param {ObjParsedData} parsedData - Parsed OBJ data.
   * @returns {Object}                 - Geometry buffers for the chunk.
   * @private
   */
  #buildGeometryForChunk(chunk, parsedData) {
    const positions = [];
    const uvs = [];
    const normals = [];
    const colors = parsedData.hasVertexColors ? [] : null;
    const indices = [];
    if (chunk.smoothingGroup === ZERO_VALUE) {
      this.#appendFlatGeometry(chunk, parsedData, positions, uvs, normals, colors, indices);
    } else {
      this.#appendSmoothGeometry(chunk, parsedData, positions, uvs, normals, colors, indices);
    }
    return {
      positions: new Float32Array(positions),
      indices,
      uvs: new Float32Array(uvs),
      normals: new Float32Array(normals),
      colors: colors ? new Float32Array(colors) : null
    };
  }
  /**
   * Builds points geometry for a chunk.
   *
   * @param {ObjMaterialChunk} chunk   - Material chunk.
   * @param {ObjParsedData} parsedData - Parsed OBJ data.
   * @returns {PointsGeometry}         - Points geometry.
   * @private
   */
  #buildPointsGeometry(chunk, parsedData) {
    const positions = _ObjGeometryBuilder.#buildVectorPositions(chunk.points, parsedData.positions);
    return new PointsGeometry(this.#webglContext, { positions });
  }
  /**
   * Builds line geometries for a chunk.
   *
   * @param {ObjMaterialChunk} chunk   - Material chunk.
   * @param {ObjParsedData} parsedData - Parsed OBJ data.
   * @returns {PolylineGeometry[]}     - Line geometries.
   * @private
   */
  #buildLineGeometries(chunk, parsedData) {
    const result = [];
    for (const lineIndices of chunk.lines) {
      const positions = _ObjGeometryBuilder.#buildVectorPositions(lineIndices, parsedData.positions);
      if (positions.length >= LINE_MIN_VERTEX_COUNT) {
        result.push(new PolylineGeometry(this.#webglContext, { positions }));
      }
    }
    return result;
  }
  /**
   * Appends the flat-shaded geometry data.
   *
   * @param {ObjMaterialChunk} chunk    - Material chunk.
   * @param {ObjParsedData} parsedData  - Parsed OBJ data.
   * @param {number[]} positionsOut     - Output positions.
   * @param {number[]} uvsOut           - Output UVs.
   * @param {number[]} normalsOut       - Output normals.
   * @param {number[] | null} colorsOut - Output colors.
   * @param {number[]} indicesOut       - Output indices.
   * @returns {void}                    - Appends the flat-shaded vertex data into the provided output buffers.
   * @private
   */
  #appendFlatGeometry(chunk, parsedData, positionsOut, uvsOut, normalsOut, colorsOut, indicesOut) {
    const positions = parsedData.positions;
    const uvs = parsedData.uvs;
    const normals = parsedData.normals;
    const colors = parsedData.colors;
    let vertexIndex = ZERO_VALUE;
    for (const triangle of chunk.triangles) {
      const faceNormal = this.#computeFaceNormal(triangle, positions);
      for (const vertex of triangle) {
        const positionIndex = vertex.positionIndex;
        const uvIndex = vertex.uvIndex;
        const normalIndex = vertex.normalIndex;
        _ObjGeometryBuilder.#appendPosition(positions, positionIndex, positionsOut);
        _ObjGeometryBuilder.#appendUv(uvs, uvIndex, uvsOut);
        if (normalIndex !== OBJ_INDEX_NOT_PROVIDED) {
          _ObjGeometryBuilder.#appendNormal(normals, normalIndex, normalsOut);
        } else {
          normalsOut.push(
            faceNormal[COMPONENT_INDEX_X],
            faceNormal[COMPONENT_INDEX_Y],
            faceNormal[COMPONENT_INDEX_Z]
          );
        }
        if (colorsOut) {
          _ObjGeometryBuilder.#appendColor(colors, positionIndex, colorsOut);
        }
        indicesOut.push(vertexIndex);
        vertexIndex += LOOP_INCREMENT;
      }
    }
  }
  /**
   * Appends the smooth-shaded geometry data.
   *
   * @param {ObjMaterialChunk} chunk    - Material chunk.
   * @param {ObjParsedData} parsedData  - Parsed OBJ data.
   * @param {number[]} positionsOut     - Output positions.
   * @param {number[]} uvsOut           - Output UVs.
   * @param {number[]} normalsOut       - Output normals.
   * @param {number[] | null} colorsOut - Output colors.
   * @param {number[]} indicesOut       - Output indices.
   * @returns {void}                    - Appends the smooth-shaded vertex data into the provided output buffers, reusing the shared vertices, when possible.
   * @private
   */
  #appendSmoothGeometry(chunk, parsedData, positionsOut, uvsOut, normalsOut, colorsOut, indicesOut) {
    const positions = parsedData.positions;
    const uvs = parsedData.uvs;
    const normals = parsedData.normals;
    const colors = parsedData.colors;
    const vertexMap = /* @__PURE__ */ new Map();
    const normalAccumulator = this.#buildNormalAccumulator(chunk, positions);
    for (const triangle of chunk.triangles) {
      for (const vertex of triangle) {
        const key = _ObjGeometryBuilder.#buildVertexKey(vertex);
        if (vertexMap.has(key)) {
          indicesOut.push(vertexMap.get(key));
          continue;
        }
        const positionIndex = vertex.positionIndex;
        const uvIndex = vertex.uvIndex;
        const normalIndex = vertex.normalIndex;
        const nextIndex = positionsOut.length / POSITION_COMPONENT_COUNT;
        vertexMap.set(key, nextIndex);
        _ObjGeometryBuilder.#appendPosition(positions, positionIndex, positionsOut);
        _ObjGeometryBuilder.#appendUv(uvs, uvIndex, uvsOut);
        if (normalIndex !== OBJ_INDEX_NOT_PROVIDED) {
          _ObjGeometryBuilder.#appendNormal(normals, normalIndex, normalsOut);
        } else {
          const smoothNormal = normalAccumulator.get(key) || DEFAULT_NORMAL;
          normalsOut.push(
            smoothNormal[COMPONENT_INDEX_X],
            smoothNormal[COMPONENT_INDEX_Y],
            smoothNormal[COMPONENT_INDEX_Z]
          );
        }
        if (colorsOut) {
          _ObjGeometryBuilder.#appendColor(colors, positionIndex, colorsOut);
        }
        indicesOut.push(nextIndex);
      }
    }
  }
  /**
   * Builds a normal accumulator map for smooth shading.
   *
   * @param {ObjMaterialChunk} chunk  - Material chunk.
   * @param {number[]} positions      - Source positions.
   * @returns {Map<string, number[]>} - Map of the `accumulated normalized` normals, keyed by the unique vertex key.
   * @private
   */
  #buildNormalAccumulator(chunk, positions) {
    const accumulators = /* @__PURE__ */ new Map();
    for (const triangle of chunk.triangles) {
      const faceNormal = this.#computeFaceNormal(triangle, positions);
      for (const vertex of triangle) {
        if (vertex.normalIndex !== OBJ_INDEX_NOT_PROVIDED) {
          continue;
        }
        const key = _ObjGeometryBuilder.#buildVertexKey(vertex);
        const current = accumulators.get(key) || [ZERO_VALUE, ZERO_VALUE, ZERO_VALUE];
        current[COMPONENT_INDEX_X] += faceNormal[COMPONENT_INDEX_X];
        current[COMPONENT_INDEX_Y] += faceNormal[COMPONENT_INDEX_Y];
        current[COMPONENT_INDEX_Z] += faceNormal[COMPONENT_INDEX_Z];
        accumulators.set(key, current);
      }
    }
    for (const [key, normal] of accumulators.entries()) {
      const length = Math.hypot(normal[COMPONENT_INDEX_X], normal[COMPONENT_INDEX_Y], normal[COMPONENT_INDEX_Z]);
      if (length > ZERO_VALUE) {
        normal[COMPONENT_INDEX_X] /= length;
        normal[COMPONENT_INDEX_Y] /= length;
        normal[COMPONENT_INDEX_Z] /= length;
      }
      accumulators.set(key, normal);
    }
    return accumulators;
  }
  /**
   * Computes a face normal for a triangle.
   *
   * @param {ObjFaceVertex[]} triangle - Triangle vertices.
   * @param {number[]} positions       - Source positions.
   * @returns {number[]}               - Normalized face normal as an `[x, y, z]` array.
   * @private
   */
  #computeFaceNormal(triangle, positions) {
    const vertexA = triangle[FIRST_INDEX];
    const vertexB = triangle[SECOND_INDEX];
    const vertexC = triangle[THIRD_INDEX];
    const ax = _ObjGeometryBuilder.#getPositionComponent(positions, vertexA.positionIndex, COMPONENT_INDEX_X);
    const ay = _ObjGeometryBuilder.#getPositionComponent(positions, vertexA.positionIndex, COMPONENT_INDEX_Y);
    const az = _ObjGeometryBuilder.#getPositionComponent(positions, vertexA.positionIndex, COMPONENT_INDEX_Z);
    const bx = _ObjGeometryBuilder.#getPositionComponent(positions, vertexB.positionIndex, COMPONENT_INDEX_X);
    const by = _ObjGeometryBuilder.#getPositionComponent(positions, vertexB.positionIndex, COMPONENT_INDEX_Y);
    const bz = _ObjGeometryBuilder.#getPositionComponent(positions, vertexB.positionIndex, COMPONENT_INDEX_Z);
    const cx = _ObjGeometryBuilder.#getPositionComponent(positions, vertexC.positionIndex, COMPONENT_INDEX_X);
    const cy = _ObjGeometryBuilder.#getPositionComponent(positions, vertexC.positionIndex, COMPONENT_INDEX_Y);
    const cz = _ObjGeometryBuilder.#getPositionComponent(positions, vertexC.positionIndex, COMPONENT_INDEX_Z);
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const length = Math.hypot(nx, ny, nz);
    if (length > ZERO_VALUE) {
      return [nx / length, ny / length, nz / length];
    }
    return DEFAULT_NORMAL;
  }
  /**
   * Appends a position to the target buffer.
   *
   * @param {number[]} sourcePositions - Source positions.
   * @param {number} index             - Position index.
   * @param {number[]} target          - Target positions buffer.
   * @returns {void}                   - Appends the referenced position triplet to the target buffer.
   * @private
   */
  static #appendPosition(sourcePositions, index, target) {
    const baseIndex = index * POSITION_COMPONENT_COUNT;
    target.push(
      sourcePositions[baseIndex + COMPONENT_INDEX_X],
      sourcePositions[baseIndex + COMPONENT_INDEX_Y],
      sourcePositions[baseIndex + COMPONENT_INDEX_Z]
    );
  }
  /**
   * Appends a UV to the target buffer.
   *
   * @param {number[]} sourceUvs - Source UVs.
   * @param {number} index       - UV-index.
   * @param {number[]} target    - Target UV-buffer.
   * @returns {void}             - Appends the referenced UV-pair to the target buffer or the default UV, when missing/invalid.
   * @private
   */
  static #appendUv(sourceUvs, index, target) {
    if (index !== OBJ_INDEX_NOT_PROVIDED && index >= ZERO_VALUE && index * UV_COMPONENT_COUNT < sourceUvs.length) {
      const baseIndex = index * UV_COMPONENT_COUNT;
      target.push(sourceUvs[baseIndex + COMPONENT_INDEX_X], sourceUvs[baseIndex + COMPONENT_INDEX_Y]);
      return;
    }
    target.push(DEFAULT_UV[COMPONENT_INDEX_X], DEFAULT_UV[COMPONENT_INDEX_Y]);
  }
  /**
   * Appends a normal to the target buffer.
   *
   * @param {number[]} sourceNormals - Source normals.
   * @param {number} index           - Normal index.
   * @param {number[]} target        - Target normal buffer.
   * @returns {void}                 - Appends the referenced normal triplet to the target buffer or the default normal, when missing/invalid.
   * @private
   */
  static #appendNormal(sourceNormals, index, target) {
    if (index !== OBJ_INDEX_NOT_PROVIDED && index >= ZERO_VALUE && index * NORMAL_COMPONENT_COUNT < sourceNormals.length) {
      const baseIndex = index * NORMAL_COMPONENT_COUNT;
      target.push(
        sourceNormals[baseIndex + COMPONENT_INDEX_X],
        sourceNormals[baseIndex + COMPONENT_INDEX_Y],
        sourceNormals[baseIndex + COMPONENT_INDEX_Z]
      );
      return;
    }
    target.push(
      DEFAULT_NORMAL[COMPONENT_INDEX_X],
      DEFAULT_NORMAL[COMPONENT_INDEX_Y],
      DEFAULT_NORMAL[COMPONENT_INDEX_Z]
    );
  }
  /**
   * Appends a color to the target buffer.
   *
   * @param {number[]} sourceColors - Source colors.
   * @param {number} index          - Color index.
   * @param {number[]} target       - Target colors buffer.
   * @returns {void}                - Appends the referenced RGB-triplet to the target buffer.
   * @private
   */
  static #appendColor(sourceColors, index, target) {
    const baseIndex = index * COLOR_COMPONENT_COUNT;
    target.push(
      sourceColors[baseIndex + COMPONENT_INDEX_X],
      sourceColors[baseIndex + COMPONENT_INDEX_Y],
      sourceColors[baseIndex + COMPONENT_INDEX_Z]
    );
  }
  /**
   * Builds a unique vertex key from the indices.
   *
   * @param {ObjFaceVertex} vertex - Face vertex.
   * @returns {string}             - Unique vertex key built from the OBJ indices.
   * @private
   */
  static #buildVertexKey(vertex) {
    return String(vertex.positionIndex) + VERTEX_KEY_SEPARATOR + String(vertex.uvIndex) + VERTEX_KEY_SEPARATOR + String(vertex.normalIndex);
  }
  /**
   * Reads the position component from the source array.
   *
   * @param {number[]} positions - Source positions.
   * @param {number} index       - Vertex index.
   * @param {number} component   - Component offset.
   * @returns {number}           - Requested position component value for the given vertex index.
   * @private
   */
  static #getPositionComponent(positions, index, component) {
    return positions[index * POSITION_COMPONENT_COUNT + component];
  }
  /**
   * Builds Vector3 positions from indices.
   *
   * @param {number[]} indices   - Position indices.
   * @param {number[]} positions - Flat positions array.
   * @returns {Vector3[]}        - Vector3 positions.
   * @private
   */
  static #buildVectorPositions(indices, positions) {
    const result = [];
    for (const index of indices) {
      const baseIndex = index * POSITION_COMPONENT_COUNT;
      const x = positions[baseIndex + COMPONENT_INDEX_X];
      const y = positions[baseIndex + COMPONENT_INDEX_Y];
      const z = positions[baseIndex + COMPONENT_INDEX_Z];
      result.push(new Vector3(x, y, z));
    }
    return result;
  }
};

// core/loaders/obj-mtl/mtl-texture-cache.js
var ERROR_WEBGL_CONTEXT_TYPE2 = "`MtlTextureCache` expects a `WebGL2RenderingContext`.";
var ERROR_TEXTURE_URL_TYPE = "`MtlTextureCache.getTexture` expects `url` as a string.";
var ERROR_OUTPUT_LIST_TYPE = "`MtlTextureCache.getTexture` expects `output` as an array.";
var ERROR_OPTIONS_TYPE = "`MtlTextureCache.getTexture` expects `options` as a plain object.";
var ERROR_CLAMP_OPTION_TYPE = "`MtlTextureCache.getTexture` expects `options.clamp` as a boolean.";
var ERROR_WRAP_S_OPTION_TYPE = "`MtlTextureCache.getTexture` expects `options.wrapS` as a number.";
var ERROR_WRAP_T_OPTION_TYPE = "`MtlTextureCache.getTexture` expects `options.wrapT` as a number.";
var CACHE_KEY_SEPARATOR = "|";
var MtlTextureCache = class _MtlTextureCache {
  /**
   * WebGL2 rendering context, used to create the textures.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Cache map of textures by URL.
   *
   * @type {Map<string, Texture2D>}
   * @private
   */
  #cache = /* @__PURE__ */ new Map();
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @throws {TypeError} When `webglContext` is not `WebGL2RenderingContext`.
   */
  constructor(webglContext) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE2);
    }
    this.#webglContext = webglContext;
  }
  /**
   * Restores a cached texture in place or replaces a disposed entry.
   * A request interrupted by context loss can be retried after restoration.
   *
   * @param {string} url                      - Texture URL.
   * @param {Texture2D[]} output              - Receives only newly loaded textures.
   * @param {Object} [options]                - Texture options.
   * @param {boolean} [options.clamp = false] - When true, uses `clamp-to-edge` on both S and T-axes.
   * @param {number} [options.wrapS]          - Optional wrap mode for S-axis.
   * @param {number} [options.wrapT]          - Optional wrap mode for T-axis.
   * @returns {Promise<Texture2D>}            - Promise, that resolves with the cached or newly created `Texture2D` instance for the given URL.
   * @throws {TypeError}                        When url or output are invalid.
   */
  async getTexture(url, output, options = {}) {
    if (typeof url !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_TEXTURE_URL_TYPE);
    }
    if (!Array.isArray(output)) {
      throw new TypeError(ERROR_OUTPUT_LIST_TYPE);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(ERROR_OPTIONS_TYPE);
    }
    const { clamp = false, wrapS, wrapT } = options;
    if (typeof clamp !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
      throw new TypeError(ERROR_CLAMP_OPTION_TYPE);
    }
    if (wrapS !== void 0 && typeof wrapS !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(ERROR_WRAP_S_OPTION_TYPE);
    }
    if (wrapT !== void 0 && typeof wrapT !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
      throw new TypeError(ERROR_WRAP_T_OPTION_TYPE);
    }
    const resolvedWrapS = wrapS !== void 0 ? wrapS : clamp ? this.#webglContext.CLAMP_TO_EDGE : this.#webglContext.REPEAT;
    const resolvedWrapT = wrapT !== void 0 ? wrapT : clamp ? this.#webglContext.CLAMP_TO_EDGE : this.#webglContext.REPEAT;
    const cacheKey = _MtlTextureCache.#buildCacheKey(url, resolvedWrapS, resolvedWrapT);
    const cachedTexture = this.#cache.get(cacheKey);
    if (cachedTexture) {
      if (!cachedTexture.isDisposed) {
        if (!cachedTexture.isLoaded) {
          throw new WebGLContextLostError();
        }
        return cachedTexture;
      }
      this.#cache.delete(cacheKey);
    }
    const state = WebGLContextState.forContext(this.#webglContext);
    const generation = state.requireGeneration();
    const texture = new Texture2D(this.#webglContext, {
      wrapS: resolvedWrapS,
      wrapT: resolvedWrapT
    });
    try {
      await texture.loadFromUrl(url);
      if (generation !== state.generation) {
        throw new WebGLContextLostError();
      }
    } catch (error) {
      texture.dispose();
      throw error;
    }
    this.#cache.set(cacheKey, texture);
    output.push(texture);
    return texture;
  }
  /**
   * Builds a cache key for texture lookup.
   *
   * @param {string} url   - Texture URL.
   * @param {number} wrapS - Wrap mode for S-axis.
   * @param {number} wrapT - Wrap mode for T-axis.
   * @returns {string}     - Cache key.
   * @private
   */
  static #buildCacheKey(url, wrapS, wrapT) {
    return String(url) + CACHE_KEY_SEPARATOR + String(wrapS) + CACHE_KEY_SEPARATOR + String(wrapT);
  }
};

// core/loaders/obj-mtl/obj-material-factory.js
var DEFAULT_TEXTURE_UNIT_INDEX = 0;
var DEFAULT_OPACITY = 1;
var DEFAULT_AMBIENT_STRENGTH = 0.2;
var COLOR_COMPONENT_COUNT2 = 3;
var DEFAULT_DIFFUSE_COLOR = new Float32Array([1, 1, 1]);
var DEFAULT_SHININESS = 16;
var DEFAULT_SPECULAR_STRENGTH = 1;
var DEFAULT_OPTICAL_DENSITY = 1;
var MIN_SHININESS = 1;
var MAX_SHININESS = 128;
var ZERO_VALUE2 = 0;
var AMBIENT_COLOR_EPSILON = 1e-4;
var FIRST_INDEX2 = 0;
var SECOND_INDEX2 = 1;
var THIRD_INDEX2 = 2;
var TEXTURE_UNIT_DIFFUSE = 0;
var TEXTURE_UNIT_AMBIENT = 1;
var TEXTURE_UNIT_SPECULAR = 2;
var TEXTURE_UNIT_ALPHA = 3;
var TEXTURE_UNIT_BUMP = 4;
var TEXTURE_UNIT_DISPLACEMENT = 5;
var TEXTURE_UNIT_REFLECTION = 6;
var MAX_TEXTURE_UNIT_OFFSET = TEXTURE_UNIT_REFLECTION;
var ERROR_WEBGL_CONTEXT_TYPE3 = "`ObjMaterialFactory` expects a `WebGL2RenderingContext`.";
var ERROR_OPTIONS_TYPE2 = "`ObjMaterialFactory` expects options as a plain object.";
var ERROR_TEXTURE_UNIT_INDEX_TYPE = "`ObjMaterialFactory` expects `textureUnitIndex` as a non-negative integer.";
var ERROR_DEFAULT_COLOR_TYPE = "`ObjMaterialFactory` expects `defaultColor` as `number[]` or `Float32Array`.";
var ERROR_DEFAULT_COLOR_LENGTH = "`ObjMaterialFactory` expects `defaultColor` to have 3 components.";
var ERROR_TEXTURE_CACHE_TYPE = "`ObjMaterialFactory` expects `textureCache` as `MtlTextureCache`.";
var ERROR_TEXTURES_OUTPUT_TYPE = "`ObjMaterialFactory.createMaterial` expects `textures` as an array.";
var ERROR_TEXTURE_UNITS_LIMIT = "`ObjMaterialFactory` cannot allocate texture units for MTL maps. Increase available texture units or reduce the number of maps.";
var ObjMaterialFactory = class _ObjMaterialFactory {
  /**
   * WebGL2 rendering context used to create the materials.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Texture unit index, used for the textured materials.
   *
   * @type {number}
   * @private
   */
  #textureUnitIndex;
  /**
   * Default diffuse color used, when no material info is available.
   *
   * @type {Float32Array}
   * @private
   */
  #defaultColor = new Float32Array(DEFAULT_DIFFUSE_COLOR);
  /**
   * Texture cache, used for loading the textures.
   *
   * @type {MtlTextureCache}
   * @private
   */
  #textureCache;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {ObjMaterialFactoryOptions} [options] - Factory options.
   * @throws {TypeError} When the inputs are invalid.
   */
  constructor(webglContext, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE3);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(ERROR_OPTIONS_TYPE2);
    }
    const {
      textureUnitIndex = DEFAULT_TEXTURE_UNIT_INDEX,
      defaultColor,
      textureCache
    } = options;
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < ZERO_VALUE2) {
      throw new TypeError(ERROR_TEXTURE_UNIT_INDEX_TYPE);
    }
    if (defaultColor !== void 0) {
      if (!Array.isArray(defaultColor) && !(defaultColor instanceof Float32Array)) {
        throw new TypeError(ERROR_DEFAULT_COLOR_TYPE);
      }
      if (defaultColor.length !== COLOR_COMPONENT_COUNT2) {
        throw new TypeError(ERROR_DEFAULT_COLOR_LENGTH);
      }
      this.#defaultColor.set(defaultColor);
    }
    if (textureCache !== void 0 && !(textureCache instanceof MtlTextureCache)) {
      throw new TypeError(ERROR_TEXTURE_CACHE_TYPE);
    }
    this.#webglContext = webglContext;
    this.#textureUnitIndex = textureUnitIndex;
    this.#textureCache = textureCache || new MtlTextureCache(webglContext);
  }
  /**
   * Creates a material instance, based on MTL data.
   *
   * @param {Object | null} definition                  - Parsed material definition.
   * @param {ObjMaterialTextureUrls | null} textureUrls - Resolved texture URLs.
   * @param {Array} textures                            - Output list of created textures.
   * @param {boolean} [useVertexColors = false]         - Whether the vertex colors are available.
   * @returns {Promise<LambertMaterial | PhongMaterial | VertexColorMaterial | MtlStandardMaterial>} - Promise, that resolves with the created material instance, based on the parsed MTL definition and the available inputs.
   * @throws {TypeError} When textures output is invalid.
   */
  async createMaterial(definition, textureUrls, textures, useVertexColors = false) {
    if (!Array.isArray(textures)) {
      throw new TypeError(ERROR_TEXTURES_OUTPUT_TYPE);
    }
    const opacity = definition ? definition.opacity : DEFAULT_OPACITY;
    if (definition && this.#requiresStandardMaterial(definition, textureUrls)) {
      this.#assertTextureUnitsAvailable(definition, textureUrls);
      const ambientColor = _ObjMaterialFactory.#resolveAmbientColor(definition);
      const material = new MtlStandardMaterial(this.#webglContext, {
        diffuseColor: definition.diffuseColor,
        ambientColor,
        specularColor: definition.specularColor,
        emissiveColor: definition.emissiveColor,
        ambientStrength: DEFAULT_AMBIENT_STRENGTH
      });
      material.setOpacity(opacity);
      material.setShininess(_ObjMaterialFactory.#clampShininess(definition.specularExponent));
      material.setSpecularStrength(DEFAULT_SPECULAR_STRENGTH);
      material.setOpticalDensity(definition.opticalDensity ?? DEFAULT_OPTICAL_DENSITY);
      material.setSpecularEnabled(_ObjMaterialFactory.#isSpecularEnabled(definition));
      if (textureUrls && definition.diffuseMap && textureUrls.diffuse) {
        const texture = await this.#textureCache.getTexture(textureUrls.diffuse, textures, {
          clamp: definition.diffuseMap.clamp
        });
        material.setDiffuseMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_DIFFUSE,
          uvOffset: definition.diffuseMap.offset,
          uvScale: definition.diffuseMap.scale
        });
      }
      if (textureUrls && definition.ambientMap && textureUrls.ambient) {
        const texture = await this.#textureCache.getTexture(textureUrls.ambient, textures, {
          clamp: definition.ambientMap.clamp
        });
        material.setAmbientMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_AMBIENT,
          uvOffset: definition.ambientMap.offset,
          uvScale: definition.ambientMap.scale
        });
      }
      if (textureUrls && definition.specularMap && textureUrls.specular) {
        const texture = await this.#textureCache.getTexture(textureUrls.specular, textures, {
          clamp: definition.specularMap.clamp
        });
        material.setSpecularMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_SPECULAR,
          uvOffset: definition.specularMap.offset,
          uvScale: definition.specularMap.scale
        });
      }
      if (textureUrls && definition.alphaMap && textureUrls.alpha) {
        const texture = await this.#textureCache.getTexture(textureUrls.alpha, textures, {
          clamp: definition.alphaMap.clamp
        });
        material.setAlphaMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_ALPHA,
          uvOffset: definition.alphaMap.offset,
          uvScale: definition.alphaMap.scale
        });
      }
      if (textureUrls && definition.bumpMap && textureUrls.bump) {
        const texture = await this.#textureCache.getTexture(textureUrls.bump, textures, {
          clamp: definition.bumpMap.clamp
        });
        material.setBumpMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_BUMP,
          uvOffset: definition.bumpMap.offset,
          uvScale: definition.bumpMap.scale
        });
        material.setBumpMultiplier(definition.bumpMap.bumpMultiplier);
      }
      if (textureUrls && definition.displacementMap && textureUrls.displacement) {
        const texture = await this.#textureCache.getTexture(textureUrls.displacement, textures, {
          clamp: definition.displacementMap.clamp
        });
        material.setDisplacementMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_DISPLACEMENT,
          uvOffset: definition.displacementMap.offset,
          uvScale: definition.displacementMap.scale
        });
      }
      if (textureUrls && definition.reflectionMap && textureUrls.reflection) {
        const texture = await this.#textureCache.getTexture(textureUrls.reflection, textures, {
          clamp: definition.reflectionMap.clamp
        });
        material.setReflectionMap(texture, {
          textureUnitIndex: this.#textureUnitIndex + TEXTURE_UNIT_REFLECTION,
          uvOffset: definition.reflectionMap.offset,
          uvScale: definition.reflectionMap.scale
        });
      }
      return material;
    }
    if (useVertexColors && !this.#hasSpecularInfo(definition)) {
      const material = new VertexColorMaterial(this.#webglContext);
      material.setOpacity(opacity);
      return material;
    }
    if (this.#hasSpecularInfo(definition)) {
      const diffuseColor = definition ? definition.diffuseColor : this.#defaultColor;
      const specularColor = definition ? definition.specularColor : new Float32Array(COLOR_COMPONENT_COUNT2);
      const shininess = _ObjMaterialFactory.#clampShininess(definition ? definition.specularExponent : null);
      const material = new PhongMaterial(this.#webglContext, {
        color: diffuseColor,
        specularColor,
        shininess
      });
      material.setOpacity(opacity);
      return material;
    }
    if (definition) {
      const material = new LambertMaterial(this.#webglContext, { color: definition.diffuseColor });
      material.setOpacity(opacity);
      return material;
    }
    const fallbackMaterial = new LambertMaterial(this.#webglContext, { color: this.#defaultColor });
    fallbackMaterial.setOpacity(opacity);
    return fallbackMaterial;
  }
  /**
   * Determines whether the material has the specular data.
   *
   * @param {Object | null} definition - Parsed material definition.
   * @returns {boolean}                - True, when the definition contains the specular exponent or the non-zero specular color.
   * @private
   */
  #hasSpecularInfo(definition) {
    if (!definition) {
      return false;
    }
    if (definition.specularExponent !== null) {
      return true;
    }
    const specular = definition.specularColor;
    return Boolean(specular && (specular[FIRST_INDEX2] > ZERO_VALUE2 || specular[SECOND_INDEX2] > ZERO_VALUE2 || specular[THIRD_INDEX2] > ZERO_VALUE2));
  }
  /**
   * Resolves the ambient color, applying fallback to diffuse the color, when needed.
   *
   * @param {Object} definition                - Parsed material definition.
   * @returns {Float32Array | number[] | null} - Resolved ambient color.
   * @private
   */
  static #resolveAmbientColor(definition) {
    if (!definition) {
      return null;
    }
    if (definition.ambientMap) {
      return definition.ambientColor;
    }
    if (_ObjMaterialFactory.#isColorNearZero(definition.ambientColor)) {
      return null;
    }
    return definition.ambientColor;
  }
  /**
   * Checks whether a color is effectively zero.
   *
   * @param {Float32Array | number[] | null} color - Color input.
   * @returns {boolean}                            - True, when color is missing or near zero.
   * @private
   */
  static #isColorNearZero(color) {
    if (!color || typeof color.length !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || color.length < COLOR_COMPONENT_COUNT2) {
      return true;
    }
    return Math.abs(color[FIRST_INDEX2]) <= AMBIENT_COLOR_EPSILON && Math.abs(color[SECOND_INDEX2]) <= AMBIENT_COLOR_EPSILON && Math.abs(color[THIRD_INDEX2]) <= AMBIENT_COLOR_EPSILON;
  }
  /**
   * Clamps the shininess value into the allowed range.
   *
   * @param {number | null} value - Specular exponent.
   * @returns {number}            - Clamped shininess value within the allowed range (falls back to the default, when input is invalid).
   * @private
   */
  static #clampShininess(value) {
    if (typeof value !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || !Number.isFinite(value)) {
      return DEFAULT_SHININESS;
    }
    return Math.min(Math.max(value, MIN_SHININESS), MAX_SHININESS);
  }
  /**
   * Determines if the material should be rendered with the standard MTL material.
   *
   * @param {Object} definition                         - Parsed material definition.
   * @param {ObjMaterialTextureUrls | null} textureUrls - Resolved texture URLs.
   * @returns {boolean}                                 - True, when the standard MTL material is required.
   * @private
   */
  #requiresStandardMaterial(definition, textureUrls) {
    if (!definition) {
      return false;
    }
    const hasMaps = Boolean(definition.diffuseMap || definition.ambientMap || definition.specularMap || definition.alphaMap || definition.bumpMap || definition.displacementMap || definition.reflectionMap);
    const hasIllumination = definition.illuminationModel !== null;
    const hasSpecular = this.#hasSpecularInfo(definition);
    if (hasMaps || hasIllumination || hasSpecular) {
      return true;
    }
    return Boolean(textureUrls && textureUrls.diffuse);
  }
  /**
   * Checks if specular lighting should be enabled.
   *
   * @param {Object} definition - Parsed material definition.
   * @returns {boolean}         - True when specular should be enabled.
   * @private
   */
  static #isSpecularEnabled(definition) {
    if (!definition || definition.illuminationModel === null) {
      return true;
    }
    return definition.illuminationModel >= SECOND_INDEX2;
  }
  /**
   * Ensures texture units are available for all required maps.
   *
   * @param {Object} definition                         - Parsed material definition.
   * @param {ObjMaterialTextureUrls | null} textureUrls - Resolved texture URLs.
   * @returns {void}
   * @throws {Error} When available texture units are insufficient.
   * @private
   */
  #assertTextureUnitsAvailable(definition, textureUrls) {
    const maxUnits = this.#webglContext.getParameter(this.#webglContext.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    if (!Number.isInteger(maxUnits) || maxUnits <= ZERO_VALUE2) {
      throw new Error(ERROR_TEXTURE_UNITS_LIMIT);
    }
    const usesDiffuse = Boolean(textureUrls && definition.diffuseMap && textureUrls.diffuse);
    const usesAmbient = Boolean(textureUrls && definition.ambientMap && textureUrls.ambient);
    const usesSpecular = Boolean(textureUrls && definition.specularMap && textureUrls.specular);
    const usesAlpha = Boolean(textureUrls && definition.alphaMap && textureUrls.alpha);
    const usesBump = Boolean(textureUrls && definition.bumpMap && textureUrls.bump);
    const usesDisplacement = Boolean(textureUrls && definition.displacementMap && textureUrls.displacement);
    const usesReflection = Boolean(textureUrls && definition.reflectionMap && textureUrls.reflection);
    let maxOffset = ZERO_VALUE2;
    if (usesDiffuse) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_DIFFUSE);
    }
    if (usesAmbient) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_AMBIENT);
    }
    if (usesSpecular) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_SPECULAR);
    }
    if (usesAlpha) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_ALPHA);
    }
    if (usesBump) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_BUMP);
    }
    if (usesDisplacement) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_DISPLACEMENT);
    }
    if (usesReflection) {
      maxOffset = Math.max(maxOffset, TEXTURE_UNIT_REFLECTION);
    }
    if (maxOffset > MAX_TEXTURE_UNIT_OFFSET) {
      throw new Error(ERROR_TEXTURE_UNITS_LIMIT);
    }
    const highestUnitIndex = this.#textureUnitIndex + maxOffset;
    if (highestUnitIndex >= maxUnits) {
      throw new Error(ERROR_TEXTURE_UNITS_LIMIT);
    }
  }
};

// core/loaders/obj-mtl/material-name-normalizer.js
var CARRIAGE_RETURN_REGEX = /\r+/gu;
var WHITESPACE_REGEX = /\s+/gu;
var QUOTE_TOKEN = '"';
var BACKSLASH_REGEX = /\\/gu;
var PATH_SEPARATOR = "/";
var EMPTY_STRING = "";
var SECOND_INDEX3 = 1;
var SPACE_SEPARATOR = " ";
var ERROR_MATERIAL_NAME_TYPE = "`MaterialNameNormalizer.normalize` expects `name` as a string.";
var MaterialNameNormalizer = class {
  /**
   * Normalizes a material name by: trimming, unquoting, collapsing spaces and fixing separators.
   *
   * @param {string} name - Raw material name input.
   * @returns {string}    - Normalized material name.
   * @throws {TypeError} When name is not a string.
   */
  static normalize(name) {
    if (typeof name !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_MATERIAL_NAME_TYPE);
    }
    let normalized = name.replace(CARRIAGE_RETURN_REGEX, EMPTY_STRING).trim();
    if (normalized.startsWith(QUOTE_TOKEN) && normalized.endsWith(QUOTE_TOKEN) && normalized.length > SECOND_INDEX3) {
      normalized = normalized.slice(SECOND_INDEX3, normalized.length - SECOND_INDEX3);
    }
    normalized = normalized.replace(BACKSLASH_REGEX, PATH_SEPARATOR);
    normalized = normalized.replace(WHITESPACE_REGEX, SPACE_SEPARATOR).trim();
    return normalized;
  }
};

// core/loaders/obj-mtl/obj-parser.js
var COMMENT_TOKEN = "#";
var OBJ_VERTEX_TOKEN = "v";
var OBJ_TEXCOORD_TOKEN = "vt";
var OBJ_NORMAL_TOKEN = "vn";
var OBJ_FACE_TOKEN = "f";
var OBJ_POINT_TOKEN = "p";
var OBJ_LINE_TOKEN = "l";
var OBJ_MATERIAL_LIB_TOKEN = "mtllib";
var OBJ_USE_MATERIAL_TOKEN = "usemtl";
var OBJ_OBJECT_TOKEN = "o";
var OBJ_GROUP_TOKEN = "g";
var OBJ_SMOOTHING_TOKEN = "s";
var OBJ_FACE_ATTRIBUTE_SEPARATOR = "/";
var DEFAULT_MATERIAL_NAME = "default";
var DEFAULT_OBJECT_NAME = "default";
var DEFAULT_GROUP_NAME = "default";
var SPACE_SEPARATOR2 = " ";
var EMPTY_STRING2 = "";
var LINE_SPLIT_REGEX = /\s+/u;
var LINE_BREAK_REGEX = /\r?\n/u;
var QUOTE_TOKEN2 = '"';
var NOT_FOUND_INDEX = -1;
var FACE_MIN_VERTEX_COUNT = 3;
var LINE_MIN_VERTEX_COUNT2 = 2;
var POSITION_COMPONENT_COUNT2 = 3;
var UV_COMPONENT_COUNT2 = 2;
var NORMAL_COMPONENT_COUNT2 = 3;
var COLOR_COMPONENT_COUNT3 = 3;
var FIRST_INDEX3 = 0;
var SECOND_INDEX4 = 1;
var THIRD_INDEX3 = 2;
var FOURTH_INDEX = 3;
var COLOR_START_INDEX = POSITION_COMPONENT_COUNT2 + SECOND_INDEX4;
var DEFAULT_SMOOTHING_GROUP = 0;
var SMOOTHING_OFF_TOKEN = "off";
var SMOOTHING_ON_TOKEN = "on";
var OBJ_INDEX_OFFSET = 1;
var OBJ_INDEX_NOT_PROVIDED2 = -1;
var OBJ_INDEX_ZERO = 0;
var DECIMAL_RADIX = 10;
var FAN_FIRST_VERTEX_INDEX = 0;
var NEXT_FACE_VERTEX_OFFSET = 1;
var CHUNK_KEY_SEPARATOR = "::";
var ERROR_MISSING_POSITION_INDEX = "OBJ face vertex is missing the position index.";
var ERROR_OBJ_TEXT_TYPE = "`ObjParser.parse` expects `objText` as a string.";
var DEFAULT_VERTEX_COLOR2 = [1, 1, 1];
var ObjParser = class _ObjParser {
  /**
   * Parsed positions array.
   *
   * @type {number[]}
   * @private
   */
  #positions = [];
  /**
   * Parsed UV array.
   *
   * @type {number[]}
   * @private
   */
  #uvs = [];
  /**
   * Parsed normals array.
   *
   * @type {number[]}
   * @private
   */
  #normals = [];
  /**
   * Parsed vertex colors array.
   *
   * @type {number[]}
   * @private
   */
  #colors = [];
  /**
   * Parsed material library references.
   *
   * @type {string[]}
   * @private
   */
  #materialLibraries = [];
  /**
   * Parsed objects.
   *
   * @type {ObjParsedObject[]}
   * @private
   */
  #objects = [];
  /**
   * Flag indicating whether any vertex colors are present.
   *
   * @type {boolean}
   * @private
   */
  #hasVertexColors = false;
  /**
   * Current object being populated.
   *
   * @type {ObjParsedObject | null}
   * @private
   */
  #currentObject = null;
  /**
   * Current group being populated.
   *
   * @type {ObjParsedGroup | null}
   * @private
   */
  #currentGroup = null;
  /**
   * Current material name.
   *
   * @type {string}
   * @private
   */
  #currentMaterialName = DEFAULT_MATERIAL_NAME;
  /**
   * Current smoothing group.
   *
   * @type {number}
   * @private
   */
  #currentSmoothingGroup = DEFAULT_SMOOTHING_GROUP;
  /**
   * Parses the OBJ text into structured data.
   *
   * @param {string} objText  - OBJ file contents.
   * @returns {ObjParsedData} - Parsed OBJ data including geometry arrays, material libraries, and `object/group/chunk` structure.
   * @throws {TypeError} When `objText` is not a string.
   */
  parse(objText) {
    if (typeof objText !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_OBJ_TEXT_TYPE);
    }
    this.#resetState();
    const lines = objText.split(LINE_BREAK_REGEX);
    for (const line of lines) {
      this.#parseLine(line);
    }
    return {
      materialLibraries: this.#materialLibraries,
      positions: this.#positions,
      uvs: this.#uvs,
      normals: this.#normals,
      colors: this.#hasVertexColors ? this.#colors : [],
      hasVertexColors: this.#hasVertexColors,
      objects: this.#objects
    };
  }
  /**
   * Resets the internal parsing state.
   *
   * @returns {void}
   * @private
   */
  #resetState() {
    this.#positions = [];
    this.#uvs = [];
    this.#normals = [];
    this.#colors = [];
    this.#materialLibraries = [];
    this.#objects = [];
    this.#hasVertexColors = false;
    this.#currentMaterialName = DEFAULT_MATERIAL_NAME;
    this.#currentSmoothingGroup = DEFAULT_SMOOTHING_GROUP;
    this.#currentObject = this.#getOrCreateObject(DEFAULT_OBJECT_NAME);
    this.#currentGroup = this.#getOrCreateGroup(this.#currentObject, DEFAULT_GROUP_NAME);
    this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
  }
  /**
   * Parses a single OBJ line.
   *
   * @param {string} line - Input line.
   * @returns {void}
   * @private
   */
  #parseLine(line) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(COMMENT_TOKEN)) {
      return;
    }
    const parts = trimmed.split(LINE_SPLIT_REGEX);
    const keyword = parts[FIRST_INDEX3];
    switch (keyword) {
      case OBJ_VERTEX_TOKEN:
        this.#parseVertex(parts);
        break;
      case OBJ_TEXCOORD_TOKEN:
        this.#parseUv(parts);
        break;
      case OBJ_NORMAL_TOKEN:
        this.#parseNormal(parts);
        break;
      case OBJ_MATERIAL_LIB_TOKEN:
        this.#parseMaterialLibrary(trimmed);
        break;
      case OBJ_USE_MATERIAL_TOKEN:
        this.#parseUseMaterial(parts);
        break;
      case OBJ_OBJECT_TOKEN:
        this.#parseObject(parts);
        break;
      case OBJ_GROUP_TOKEN:
        this.#parseGroup(parts);
        break;
      case OBJ_SMOOTHING_TOKEN:
        this.#parseSmoothing(parts);
        break;
      case OBJ_FACE_TOKEN:
        this.#parseFace(parts);
        break;
      case OBJ_POINT_TOKEN:
        this.#parsePoints(parts);
        break;
      case OBJ_LINE_TOKEN:
        this.#parseLineElement(parts);
        break;
      default:
        break;
    }
  }
  /**
   * Parses a vertex position (and optional vertex color).
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseVertex(parts) {
    const position = _ObjParser.#parseFloatTriplet(parts, POSITION_COMPONENT_COUNT2);
    this.#positions.push(...position);
    if (parts.length >= COLOR_START_INDEX + COLOR_COMPONENT_COUNT3) {
      if (!this.#hasVertexColors) {
        this.#hasVertexColors = true;
        this.#fillMissingColors();
      }
      const color = _ObjParser.#parseFloatTripletFromOffset(parts, COLOR_START_INDEX);
      this.#colors.push(...color);
      return;
    }
    if (this.#hasVertexColors) {
      const defaultColor = _ObjParser.#getDefaultVertexColor();
      this.#colors.push(...defaultColor);
    }
  }
  /**
   * Parses a UV coordinate.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseUv(parts) {
    const uv = _ObjParser.#parseFloatPair(parts);
    this.#uvs.push(...uv);
  }
  /**
   * Parses a vertex normal.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseNormal(parts) {
    const normal = _ObjParser.#parseFloatTriplet(parts, NORMAL_COMPONENT_COUNT2);
    this.#normals.push(...normal);
  }
  /**
   * Parses `mtllib` line and stores all referenced files.
   *
   * @param {string} line - Full line text.
   * @returns {void}
   * @private
   */
  #parseMaterialLibrary(line) {
    const tokens = _ObjParser.#splitTokens(line);
    if (tokens.length <= SECOND_INDEX4) {
      return;
    }
    const libraries = tokens.slice(SECOND_INDEX4);
    for (const library of libraries) {
      if (library) {
        this.#materialLibraries.push(library);
      }
    }
  }
  /**
   * Parses `usemtl` line and sets current material.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseUseMaterial(parts) {
    const rawMaterialName = parts.slice(SECOND_INDEX4).join(SPACE_SEPARATOR2) || DEFAULT_MATERIAL_NAME;
    const normalizedName = MaterialNameNormalizer.normalize(rawMaterialName);
    this.#currentMaterialName = normalizedName || DEFAULT_MATERIAL_NAME;
    this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
  }
  /**
   * Parses `o` line and sets current object.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseObject(parts) {
    const objectName = parts.slice(SECOND_INDEX4).join(SPACE_SEPARATOR2) || DEFAULT_OBJECT_NAME;
    this.#currentObject = this.#getOrCreateObject(objectName);
    this.#currentGroup = this.#getOrCreateGroup(this.#currentObject, DEFAULT_GROUP_NAME);
    this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
  }
  /**
   * Parses `g` line and sets current group.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseGroup(parts) {
    const groupName = parts.slice(SECOND_INDEX4).join(SPACE_SEPARATOR2) || DEFAULT_GROUP_NAME;
    this.#currentGroup = this.#getOrCreateGroup(this.#currentObject, groupName);
    this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
  }
  /**
   * Parses the smoothing group line.
   *
   * @param {string[]} parts - Split line parts.
   * @returns {void}
   * @private
   */
  #parseSmoothing(parts) {
    const smoothingValue = parts[SECOND_INDEX4] || SMOOTHING_OFF_TOKEN;
    if (smoothingValue === SMOOTHING_OFF_TOKEN || smoothingValue === String(DEFAULT_SMOOTHING_GROUP)) {
      this.#currentSmoothingGroup = DEFAULT_SMOOTHING_GROUP;
    } else if (smoothingValue === SMOOTHING_ON_TOKEN) {
      this.#currentSmoothingGroup = OBJ_INDEX_OFFSET;
    } else {
      const parsed = Number.parseInt(smoothingValue, DECIMAL_RADIX);
      this.#currentSmoothingGroup = Number.isFinite(parsed) ? parsed : OBJ_INDEX_OFFSET;
    }
    this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
  }
  /**
   * Parses a face line and appends the triangles to current chunk.
   *
   * @param {string[]} parts - Face line parts.
   * @returns {void}
   * @throws {Error} When position index is missing.
   * @private
   */
  #parseFace(parts) {
    const faceVertices = parts.slice(SECOND_INDEX4);
    if (faceVertices.length < FACE_MIN_VERTEX_COUNT) {
      return;
    }
    const vertices = faceVertices.map((vertex) => this.#resolveFaceVertex(vertex));
    const chunk = this.#getOrCreateMaterialChunk(
      this.#currentGroup,
      this.#currentMaterialName,
      this.#currentSmoothingGroup
    );
    for (let index = SECOND_INDEX4; index < vertices.length - NEXT_FACE_VERTEX_OFFSET; index += NEXT_FACE_VERTEX_OFFSET) {
      const firstVertex = vertices[FAN_FIRST_VERTEX_INDEX];
      const secondVertex = vertices[index];
      const thirdVertex = vertices[index + NEXT_FACE_VERTEX_OFFSET];
      chunk.triangles.push([firstVertex, secondVertex, thirdVertex]);
    }
  }
  /**
   * Parses a point line and appends indices to current chunk.
   *
   * @param {string[]} parts - Point line parts.
   * @returns {void}
   * @private
   */
  #parsePoints(parts) {
    const vertices = parts.slice(SECOND_INDEX4);
    if (!vertices.length) {
      return;
    }
    const chunk = this.#getOrCreateMaterialChunk(
      this.#currentGroup,
      this.#currentMaterialName,
      this.#currentSmoothingGroup
    );
    for (const vertex of vertices) {
      const positionIndex = this.#resolveVertexPositionIndex(vertex);
      if (positionIndex !== OBJ_INDEX_NOT_PROVIDED2) {
        chunk.points.push(positionIndex);
      }
    }
  }
  /**
   * Parses a line definition and appends it to current chunk.
   *
   * @param {string[]} parts - Line line parts.
   * @returns {void}
   * @private
   */
  #parseLineElement(parts) {
    const vertices = parts.slice(SECOND_INDEX4);
    if (vertices.length < LINE_MIN_VERTEX_COUNT2) {
      return;
    }
    const indices = [];
    for (const vertex of vertices) {
      const positionIndex = this.#resolveVertexPositionIndex(vertex);
      if (positionIndex !== OBJ_INDEX_NOT_PROVIDED2) {
        indices.push(positionIndex);
      }
    }
    if (indices.length < LINE_MIN_VERTEX_COUNT2) {
      return;
    }
    const chunk = this.#getOrCreateMaterialChunk(this.#currentGroup, this.#currentMaterialName, this.#currentSmoothingGroup);
    chunk.lines.push(indices);
  }
  /**
   * Resolves a face vertex definition into the indices.
   *
   * @param {string} vertexData - Face vertex string.
   * @returns {ObjFaceVertex}   - Resolved face vertex indices.
   * @throws {Error} When position index is missing.
   * @private
   */
  #resolveFaceVertex(vertexData) {
    const indices = vertexData.split(OBJ_FACE_ATTRIBUTE_SEPARATOR);
    const positionIndex = _ObjParser.#parseIndex(indices[FIRST_INDEX3], this.#positions.length / POSITION_COMPONENT_COUNT2);
    const uvIndex = _ObjParser.#parseIndex(indices[SECOND_INDEX4], this.#uvs.length / UV_COMPONENT_COUNT2);
    const normalIndex = _ObjParser.#parseIndex(indices[THIRD_INDEX3], this.#normals.length / NORMAL_COMPONENT_COUNT2);
    if (positionIndex === OBJ_INDEX_NOT_PROVIDED2) {
      throw new Error(ERROR_MISSING_POSITION_INDEX);
    }
    return {
      positionIndex,
      uvIndex,
      normalIndex
    };
  }
  /**
   * Resolves a vertex token into a position index.
   *
   * @param {string} vertexData - Vertex data string.
   * @returns {number}          - Resolved position index or `-1`.
   * @private
   */
  #resolveVertexPositionIndex(vertexData) {
    const indices = vertexData.split(OBJ_FACE_ATTRIBUTE_SEPARATOR);
    return _ObjParser.#parseIndex(indices[FIRST_INDEX3], this.#positions.length / POSITION_COMPONENT_COUNT2);
  }
  /**
   * Creates or returns a parsed object entry.
   *
   * @param {string} name       - Object name.
   * @returns {ObjParsedObject} - Existing or newly created object entry for the given name.
   * @private
   */
  #getOrCreateObject(name) {
    const targetName = name || DEFAULT_OBJECT_NAME;
    const existing = this.#objects.find((object2) => object2.name === targetName);
    if (existing) {
      return existing;
    }
    const object = {
      name: targetName,
      groups: [],
      groupMap: /* @__PURE__ */ new Map()
    };
    this.#objects.push(object);
    return object;
  }
  /**
   * Creates or returns a parsed group entry.
   *
   * @param {ObjParsedObject} object - Target object.
   * @param {string} name            - Group name.
   * @returns {ObjParsedGroup}       - Existing or newly created group entry for the given name within the object.
   * @private
   */
  #getOrCreateGroup(object, name) {
    const targetName = name || DEFAULT_GROUP_NAME;
    if (object.groupMap.has(targetName)) {
      return object.groupMap.get(targetName);
    }
    const group = {
      name: targetName,
      materialChunks: [],
      chunkMap: /* @__PURE__ */ new Map()
    };
    object.groups.push(group);
    object.groupMap.set(targetName, group);
    return group;
  }
  /**
   * Creates or returns a material chunk for a group.
   *
   * @param {ObjParsedGroup} group  - Target group.
   * @param {string} materialName   - Material name.
   * @param {number} smoothingGroup - Smoothing group.
   * @returns {ObjMaterialChunk}    - Existing or newly created material chunk for the material name and the smoothing group.
   * @private
   */
  #getOrCreateMaterialChunk(group, materialName, smoothingGroup) {
    const materialKey = materialName || DEFAULT_MATERIAL_NAME;
    const key = materialKey + CHUNK_KEY_SEPARATOR + String(smoothingGroup);
    if (group.chunkMap.has(key)) {
      return group.chunkMap.get(key);
    }
    const chunk = {
      materialName: materialKey,
      smoothingGroup,
      triangles: [],
      points: [],
      lines: []
    };
    group.materialChunks.push(chunk);
    group.chunkMap.set(key, chunk);
    return chunk;
  }
  /**
   * Fills missing colors with defaults for already parsed vertices.
   *
   * @returns {void}
   * @private
   */
  #fillMissingColors() {
    const vertexCount = this.#positions.length / POSITION_COMPONENT_COUNT2;
    const defaultColor = _ObjParser.#getDefaultVertexColor();
    for (let index = this.#colors.length / COLOR_COMPONENT_COUNT3; index < vertexCount; index += NEXT_FACE_VERTEX_OFFSET) {
      this.#colors.push(...defaultColor);
    }
  }
  /**
   * Parses the OBJ index string into the zero-based index.
   *
   * @param {string} value     - OBJ index string.
   * @param {number} maxLength - Maximum element count.
   * @returns {number}         - Zero-based index, resolved from the OBJ indexing rules, or `-1`, when missing/invalid.
   * @private
   */
  static #parseIndex(value, maxLength) {
    if (!value) {
      return OBJ_INDEX_NOT_PROVIDED2;
    }
    const indexValue = Number.parseInt(value, DECIMAL_RADIX);
    if (maxLength === DEFAULT_SMOOTHING_GROUP) {
      return OBJ_INDEX_NOT_PROVIDED2;
    }
    if (Number.isNaN(indexValue) || indexValue === OBJ_INDEX_ZERO) {
      return OBJ_INDEX_NOT_PROVIDED2;
    }
    if (indexValue > DEFAULT_SMOOTHING_GROUP) {
      return indexValue - OBJ_INDEX_OFFSET;
    }
    return maxLength + indexValue;
  }
  /**
   * Parses the float triplet from the line parts.
   *
   * @param {string[]} parts  - Line parts.
   * @param {number} expected - Expected component count.
   * @returns {number[]}      - Parsed float triplet `[x, y, z]` (returns zeros, when components are missing).
   * @private
   */
  static #parseFloatTriplet(parts, expected) {
    if (parts.length <= expected) {
      return [DEFAULT_SMOOTHING_GROUP, DEFAULT_SMOOTHING_GROUP, DEFAULT_SMOOTHING_GROUP];
    }
    return [
      Number.parseFloat(parts[SECOND_INDEX4]),
      Number.parseFloat(parts[THIRD_INDEX3]),
      Number.parseFloat(parts[FOURTH_INDEX])
    ];
  }
  /**
   * Parses the float pair from the line parts.
   *
   * @param {string[]} parts - Line parts.
   * @returns {number[]}     - Parsed float pair `[u, v]` (returns zeros, when components are missing).
   * @private
   */
  static #parseFloatPair(parts) {
    if (parts.length <= THIRD_INDEX3) {
      return [DEFAULT_SMOOTHING_GROUP, DEFAULT_SMOOTHING_GROUP];
    }
    return [
      Number.parseFloat(parts[SECOND_INDEX4]),
      Number.parseFloat(parts[THIRD_INDEX3])
    ];
  }
  /**
   * Parses the float triplet starting from a specific offset.
   *
   * @param {string[]} parts - Line parts.
   * @param {number} offset  - Offset index for the first component.
   * @returns {number[]}     - Parsed float triplet starting at `offset` (returns zeros, when components are missing).
   * @private
   */
  static #parseFloatTripletFromOffset(parts, offset) {
    if (parts.length <= offset + THIRD_INDEX3) {
      return [DEFAULT_SMOOTHING_GROUP, DEFAULT_SMOOTHING_GROUP, DEFAULT_SMOOTHING_GROUP];
    }
    return [
      Number.parseFloat(parts[offset]),
      Number.parseFloat(parts[offset + SECOND_INDEX4]),
      Number.parseFloat(parts[offset + THIRD_INDEX3])
    ];
  }
  /**
   * Splits a line into tokens, while respecting quotes.
   *
   * @param {string} line - Line to split.
   * @returns {string[]}  - Tokenized line parts with the quoted substrings, preserved as single tokens.
   * @private
   */
  static #splitTokens(line) {
    let sanitized = line;
    const commentIndex = sanitized.indexOf(COMMENT_TOKEN);
    if (commentIndex !== NOT_FOUND_INDEX) {
      sanitized = sanitized.slice(FIRST_INDEX3, commentIndex);
    }
    sanitized = sanitized.trim();
    if (!sanitized) {
      return [];
    }
    const tokens = [];
    let currentToken = EMPTY_STRING2;
    let inQuotes = false;
    for (const char of sanitized) {
      if (char === QUOTE_TOKEN2) {
        inQuotes = !inQuotes;
        continue;
      }
      if (!inQuotes && LINE_SPLIT_REGEX.test(char)) {
        if (currentToken) {
          tokens.push(currentToken);
          currentToken = EMPTY_STRING2;
        }
        continue;
      }
      currentToken += char;
    }
    if (currentToken) {
      tokens.push(currentToken);
    }
    return tokens;
  }
  /**
   * Returns default vertex color (white).
   *
   * @returns {number[]} - Default vertex color triplet (the white color).
   * @private
   */
  static #getDefaultVertexColor() {
    return DEFAULT_VERTEX_COLOR2;
  }
};

// core/loaders/obj-mtl/mtl-parser.js
var COMMENT_TOKEN2 = "#";
var MTL_NEW_MATERIAL_TOKEN = "newmtl";
var MTL_DIFFUSE_COLOR_TOKEN = "Kd";
var MTL_AMBIENT_COLOR_TOKEN = "Ka";
var MTL_SPECULAR_COLOR_TOKEN = "Ks";
var MTL_EMISSIVE_COLOR_TOKEN = "Ke";
var MTL_SPECULAR_EXPONENT_TOKEN = "Ns";
var MTL_OPTICAL_DENSITY_TOKEN = "Ni";
var MTL_ILLUMINATION_MODEL_TOKEN = "illum";
var MTL_DIFFUSE_MAP_TOKEN = "map_Kd";
var MTL_AMBIENT_MAP_TOKEN = "map_Ka";
var MTL_SPECULAR_MAP_TOKEN = "map_Ks";
var MTL_ALPHA_MAP_TOKEN = "map_d";
var MTL_BUMP_MAP_TOKEN = "bump";
var MTL_BUMP_MAP_ALT_TOKEN = "map_Bump";
var MTL_BUMP_MAP_LOWER_TOKEN = "map_bump";
var MTL_DISPLACEMENT_MAP_TOKEN = "disp";
var MTL_REFLECTION_MAP_TOKEN = "refl";
var MTL_OPACITY_TOKEN = "d";
var MTL_TRANSPARENCY_TOKEN = "Tr";
var MTL_MAP_OPTION_SCALE = "-s";
var MTL_MAP_OPTION_OFFSET = "-o";
var MTL_MAP_OPTION_CLAMP = "-clamp";
var MTL_MAP_OPTION_BUMP_MULTIPLIER = "-bm";
var MTL_MAP_OPTION_BLENDU = "-blendu";
var MTL_MAP_OPTION_BLENDV = "-blendv";
var MTL_MAP_OPTION_IMFCHAN = "-imfchan";
var MTL_MAP_OPTION_MM = "-mm";
var MTL_MAP_OPTION_TEXRES = "-texres";
var MTL_MAP_OPTION_TYPE = "-type";
var DEFAULT_MAP_OFFSET = new Float32Array([0, 0]);
var DEFAULT_MAP_SCALE = new Float32Array([1, 1]);
var DEFAULT_MAP_CLAMP = false;
var DEFAULT_BUMP_MULTIPLIER = 1;
var CLAMP_ON_TOKEN = "on";
var CLAMP_OFF_TOKEN = "off";
var CLAMP_ON_NUMERIC_TOKEN = "1";
var CLAMP_OFF_NUMERIC_TOKEN = "0";
var MTL_MAP_UV_COMPONENTS = 2;
var MTL_MAP_OPTIONAL_VECTOR_COMPONENTS = 1;
var MTL_MAP_BLEND_COMPONENTS = 1;
var MTL_MAP_IMFCHAN_COMPONENTS = 1;
var MTL_MAP_MM_COMPONENTS = 2;
var MTL_MAP_TEXRES_COMPONENTS = 1;
var MTL_MAP_TYPE_COMPONENTS = 1;
var MTL_MAP_SCALAR_COMPONENTS = 1;
var COLOR_COMPONENT_COUNT4 = 3;
var DEFAULT_OPACITY2 = 1;
var DEFAULT_DIFFUSE_COLOR2 = new Float32Array([1, 1, 1]);
var DEFAULT_SPECULAR_COLOR = new Float32Array([0, 0, 0]);
var DEFAULT_AMBIENT_COLOR = new Float32Array([0, 0, 0]);
var DEFAULT_EMISSIVE_COLOR = new Float32Array([0, 0, 0]);
var ZERO_VALUE3 = 0;
var EMPTY_STRING3 = "";
var SPACE_SEPARATOR3 = " ";
var LINE_SPLIT_REGEX2 = /\s+/u;
var LINE_BREAK_REGEX2 = /\r?\n/u;
var MAP_FLOAT_TOKEN_REGEX = /^[+-]?(?:\d+\.?\d*|\d*\.?\d+)(?:[eE][+-]?\d+)?$/u;
var HYPHEN_SEPARATOR = "-";
var QUOTE_TOKEN3 = '"';
var NOT_FOUND_INDEX2 = -1;
var FIRST_INDEX4 = 0;
var SECOND_INDEX5 = 1;
var THIRD_INDEX4 = 2;
var FOURTH_INDEX2 = 3;
var DECIMAL_RADIX2 = 10;
var ERROR_MTL_TEXT_TYPE = "`MtlParser.parse` expects `mtlText` as a string.";
var MtlParser = class _MtlParser {
  /**
   * Parses the MTL text into the material definitions.
   *
   * @param {string} mtlText                   - MTL file contents.
   * @returns {Map<string, ParsedMtlMaterial>} - Map of parsed materials keyed by the material name.
   * @throws {TypeError} When mtlText is not a string.
   */
  parse(mtlText) {
    if (typeof mtlText !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_MTL_TEXT_TYPE);
    }
    const materials = /* @__PURE__ */ new Map();
    const lines = mtlText.split(LINE_BREAK_REGEX2);
    let currentMaterial = null;
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(COMMENT_TOKEN2)) {
        continue;
      }
      const parts = trimmed.split(LINE_SPLIT_REGEX2);
      const keyword = parts[FIRST_INDEX4];
      switch (keyword) {
        case MTL_NEW_MATERIAL_TOKEN: {
          const rawName = parts.slice(SECOND_INDEX5).join(SPACE_SEPARATOR3);
          const name = rawName ? MaterialNameNormalizer.normalize(rawName) : EMPTY_STRING3;
          if (!name) {
            currentMaterial = null;
            break;
          }
          currentMaterial = {
            name,
            diffuseColor: new Float32Array(DEFAULT_DIFFUSE_COLOR2),
            ambientColor: new Float32Array(DEFAULT_AMBIENT_COLOR),
            specularColor: new Float32Array(DEFAULT_SPECULAR_COLOR),
            emissiveColor: new Float32Array(DEFAULT_EMISSIVE_COLOR),
            diffuseMap: null,
            ambientMap: null,
            specularMap: null,
            alphaMap: null,
            bumpMap: null,
            displacementMap: null,
            reflectionMap: null,
            specularExponent: null,
            opticalDensity: null,
            illuminationModel: null,
            opacity: DEFAULT_OPACITY2
          };
          materials.set(name, currentMaterial);
          break;
        }
        case MTL_AMBIENT_COLOR_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const color = _MtlParser.#parseFloatTriplet(parts, COLOR_COMPONENT_COUNT4);
          currentMaterial.ambientColor.set(color);
          break;
        }
        case MTL_DIFFUSE_COLOR_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const color = _MtlParser.#parseFloatTriplet(parts, COLOR_COMPONENT_COUNT4);
          currentMaterial.diffuseColor.set(color);
          break;
        }
        case MTL_SPECULAR_COLOR_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const color = _MtlParser.#parseFloatTriplet(parts, COLOR_COMPONENT_COUNT4);
          currentMaterial.specularColor.set(color);
          break;
        }
        case MTL_EMISSIVE_COLOR_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const color = _MtlParser.#parseFloatTriplet(parts, COLOR_COMPONENT_COUNT4);
          currentMaterial.emissiveColor.set(color);
          break;
        }
        case MTL_SPECULAR_EXPONENT_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          currentMaterial.specularExponent = _MtlParser.#parseFloatValue(parts[SECOND_INDEX5]);
          break;
        }
        case MTL_OPTICAL_DENSITY_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          currentMaterial.opticalDensity = _MtlParser.#parseFloatValue(parts[SECOND_INDEX5]);
          break;
        }
        case MTL_ILLUMINATION_MODEL_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const illumValue = Number.parseInt(parts[SECOND_INDEX5], DECIMAL_RADIX2);
          currentMaterial.illuminationModel = Number.isFinite(illumValue) ? illumValue : null;
          break;
        }
        case MTL_DIFFUSE_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.diffuseMap = mapData;
          break;
        }
        case MTL_AMBIENT_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.ambientMap = mapData;
          break;
        }
        case MTL_SPECULAR_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.specularMap = mapData;
          break;
        }
        case MTL_ALPHA_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.alphaMap = mapData;
          break;
        }
        case MTL_BUMP_MAP_TOKEN:
        case MTL_BUMP_MAP_ALT_TOKEN:
        case MTL_BUMP_MAP_LOWER_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.bumpMap = mapData;
          break;
        }
        case MTL_DISPLACEMENT_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.displacementMap = mapData;
          break;
        }
        case MTL_REFLECTION_MAP_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const mapData = _MtlParser.#parseMtlMapLine(trimmed);
          currentMaterial.reflectionMap = mapData;
          break;
        }
        case MTL_OPACITY_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const value = _MtlParser.#parseFloatValue(parts[SECOND_INDEX5]);
          if (value !== null) {
            currentMaterial.opacity = value;
          }
          break;
        }
        case MTL_TRANSPARENCY_TOKEN: {
          if (!currentMaterial) {
            break;
          }
          const value = _MtlParser.#parseFloatValue(parts[SECOND_INDEX5]);
          if (value !== null) {
            currentMaterial.opacity = DEFAULT_OPACITY2 - value;
          }
          break;
        }
        default:
          break;
      }
    }
    return materials;
  }
  /**
   * Parses a float triplet from line parts.
   *
   * @param {string[]} parts  - Line parts.
   * @param {number} expected - Expected component count.
   * @returns {number[]}      - Array of parsed float components, returns zeros when values are missing.
   * @private
   */
  static #parseFloatTriplet(parts, expected) {
    if (parts.length <= expected) {
      return [ZERO_VALUE3, ZERO_VALUE3, ZERO_VALUE3];
    }
    return [
      Number.parseFloat(parts[SECOND_INDEX5]),
      Number.parseFloat(parts[THIRD_INDEX4]),
      Number.parseFloat(parts[FOURTH_INDEX2])
    ];
  }
  /**
   * Parses a float value from string.
   *
   * @param {string} value    - String value.
   * @returns {number | null} - Parsed finite float value, or `null` when the input is empty or not a finite number.
   * @private
   */
  static #parseFloatValue(value) {
    if (!value) {
      return null;
    }
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  /**
   * Parses the texture map line and extracts the file path.
   *
   * @param {string} line                  - Full `map_*` line.
   * @returns {ParsedMtlTextureMap | null} - Parsed texture map data, or null when no path is found.
   * @private
   */
  static #parseMtlMapLine(line) {
    if (typeof line !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      return null;
    }
    let sanitized = line;
    const commentIndex = sanitized.indexOf(COMMENT_TOKEN2);
    if (commentIndex !== NOT_FOUND_INDEX2) {
      sanitized = sanitized.slice(FIRST_INDEX4, commentIndex);
    }
    sanitized = sanitized.trim();
    if (!sanitized) {
      return null;
    }
    const tokens = _MtlParser.#splitTokens(sanitized);
    if (tokens.length <= SECOND_INDEX5) {
      return null;
    }
    const mapData = _MtlParser.#createDefaultTextureMap();
    let index = SECOND_INDEX5;
    while (index < tokens.length) {
      const token = tokens[index];
      if (token.startsWith(HYPHEN_SEPARATOR)) {
        switch (token) {
          case MTL_MAP_OPTION_SCALE:
            index = _MtlParser.#consumeMapVectorOption(mapData.scale, tokens, index, DEFAULT_MAP_SCALE);
            break;
          case MTL_MAP_OPTION_OFFSET:
            index = _MtlParser.#consumeMapVectorOption(mapData.offset, tokens, index, DEFAULT_MAP_OFFSET);
            break;
          case MTL_MAP_OPTION_CLAMP:
            mapData.clamp = _MtlParser.#parseClampToken(tokens[index + SECOND_INDEX5]);
            index += MTL_MAP_SCALAR_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_BUMP_MULTIPLIER:
            mapData.bumpMultiplier = _MtlParser.#parseFloatValue(tokens[index + SECOND_INDEX5]) ?? DEFAULT_BUMP_MULTIPLIER;
            index += MTL_MAP_SCALAR_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_BLENDU:
          case MTL_MAP_OPTION_BLENDV:
            index += MTL_MAP_BLEND_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_IMFCHAN:
            index += MTL_MAP_IMFCHAN_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_MM:
            index += MTL_MAP_MM_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_TEXRES:
            index += MTL_MAP_TEXRES_COMPONENTS + SECOND_INDEX5;
            break;
          case MTL_MAP_OPTION_TYPE:
            index += MTL_MAP_TYPE_COMPONENTS + SECOND_INDEX5;
            break;
          default:
            index += SECOND_INDEX5;
            break;
        }
        continue;
      }
      const rawPath = tokens.slice(index).join(SPACE_SEPARATOR3);
      const path = _MtlParser.#normalizeQuotedPath(rawPath);
      if (!path) {
        return null;
      }
      mapData.path = path;
      return mapData;
    }
    return null;
  }
  /**
   * Splits the line into tokens, while respecting the quotes.
   *
   * @param {string} line - Line to split.
   * @returns {string[]}  - Tokenized line parts with quotes preserved as a single token.
   * @private
   */
  static #splitTokens(line) {
    const tokens = [];
    let currentToken = EMPTY_STRING3;
    let inQuotes = false;
    for (const char of line) {
      if (char === QUOTE_TOKEN3) {
        inQuotes = !inQuotes;
        continue;
      }
      if (!inQuotes && LINE_SPLIT_REGEX2.test(char)) {
        if (currentToken) {
          tokens.push(currentToken);
          currentToken = EMPTY_STRING3;
        }
        continue;
      }
      currentToken += char;
    }
    if (currentToken) {
      tokens.push(currentToken);
    }
    return tokens;
  }
  /**
   * Creates a default texture map definition.
   *
   * @returns {ParsedMtlTextureMap} - Parsed texture map object with defaults.
   * @private
   */
  static #createDefaultTextureMap() {
    return {
      path: EMPTY_STRING3,
      offset: new Float32Array(DEFAULT_MAP_OFFSET),
      scale: new Float32Array(DEFAULT_MAP_SCALE),
      clamp: DEFAULT_MAP_CLAMP,
      bumpMultiplier: DEFAULT_BUMP_MULTIPLIER
    };
  }
  /**
   * Applies the vector map option to the target array.
   *
   * @param {Float32Array} target   - Target vector array.
   * @param {string[]} tokens       - Parsed tokens.
   * @param {number} startIndex     - Index of the first component.
   * @param {Float32Array} fallback - Fallback vector.
   * @returns {void}
   * @private
   */
  static #applyMapVector(target, tokens, startIndex, fallback) {
    const x = _MtlParser.#parseMapFloatToken(tokens[startIndex], fallback[FIRST_INDEX4]);
    const y = _MtlParser.#parseMapFloatToken(tokens[startIndex + SECOND_INDEX5], fallback[SECOND_INDEX5]);
    target[FIRST_INDEX4] = x;
    target[SECOND_INDEX5] = y;
  }
  /**
   * Consumes map vector options (scale/offset), handling the optional third component.
   *
   * @param {Float32Array} target   - Target vector array.
   * @param {string[]} tokens       - Parsed tokens.
   * @param {number} optionIndex    - Index of the option token.
   * @param {Float32Array} fallback - Fallback vector.
   * @returns {number}              - Next index to continue parsing.
   * @private
   */
  static #consumeMapVectorOption(target, tokens, optionIndex, fallback) {
    const startIndex = optionIndex + SECOND_INDEX5;
    _MtlParser.#applyMapVector(target, tokens, startIndex, fallback);
    let nextIndex = startIndex + MTL_MAP_UV_COMPONENTS;
    const thirdToken = tokens[nextIndex];
    if (_MtlParser.#isNumericToken(thirdToken) && tokens.length > nextIndex + SECOND_INDEX5) {
      nextIndex += MTL_MAP_OPTIONAL_VECTOR_COMPONENTS;
    }
    return nextIndex;
  }
  /**
   * Parses a float token for map options.
   *
   * @param {string} token    - Token value.
   * @param {number} fallback - Fallback value.
   * @returns {number}        - Parsed float value or fallback.
   * @private
   */
  static #parseMapFloatToken(token, fallback) {
    if (!_MtlParser.#isNumericToken(token)) {
      return fallback;
    }
    const parsed = Number.parseFloat(token);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  /**
   * Checks if the token is a numeric value.
   *
   * @param {string} token - Token value.
   * @returns {boolean}    - True when token is numeric.
   * @private
   */
  static #isNumericToken(token) {
    if (typeof token !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      return false;
    }
    return MAP_FLOAT_TOKEN_REGEX.test(token);
  }
  /**
   * Parses clamp option token.
   *
   * @param {string} token - Clamp option token.
   * @returns {boolean}    - True when clamp should be enabled.
   * @private
   */
  static #parseClampToken(token) {
    if (!token) {
      return DEFAULT_MAP_CLAMP;
    }
    const normalized = token.toLowerCase();
    if (normalized === CLAMP_ON_TOKEN || normalized === CLAMP_ON_NUMERIC_TOKEN) {
      return true;
    }
    if (normalized === CLAMP_OFF_TOKEN || normalized === CLAMP_OFF_NUMERIC_TOKEN) {
      return false;
    }
    return DEFAULT_MAP_CLAMP;
  }
  /**
   * Normalizes a quoted path string.
   *
   * @param {string} path - Path token.
   * @returns {string}    - Normalized path without the wrapping quotes.
   * @private
   */
  static #normalizeQuotedPath(path) {
    if (typeof path !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      return EMPTY_STRING3;
    }
    let normalized = path.trim();
    if (normalized.startsWith(QUOTE_TOKEN3) && normalized.endsWith(QUOTE_TOKEN3) && normalized.length > SECOND_INDEX5) {
      normalized = normalized.slice(SECOND_INDEX5, normalized.length - SECOND_INDEX5);
    }
    return normalized.trim();
  }
};

// core/loaders/obj-mtl/obj-mtl-loader.js
var DEFAULT_TEXTURE_UNIT_INDEX2 = 0;
var DEFAULT_DIFFUSE_COLOR3 = new Float32Array([1, 1, 1]);
var DEFAULT_OPACITY3 = 1;
var EMPTY_STRING4 = "";
var DEFAULT_BASE_URL = EMPTY_STRING4;
var PATH_SEPARATOR2 = "/";
var DOT_SLASH_PREFIX = "./";
var BACKSLASH_SEPARATOR = "\\";
var BACKSLASH_REGEX2 = /\\/gu;
var MULTIPLE_SLASHES_REGEX = /\/{2,}/gu;
var ABSOLUTE_URL_REGEX = /^[a-zA-Z][a-zA-Z\d+.-]*:/u;
var QUOTE_TOKEN4 = '"';
var NOT_FOUND_INDEX3 = -1;
var SECOND_INDEX6 = 1;
var BASE_PATH_SLICE_OFFSET = 1;
var ZERO_VALUE4 = 0;
var COLOR_COMPONENT_COUNT5 = 3;
var ENTRY_TYPE_MESH2 = "mesh";
var ENTRY_TYPE_POINTS2 = "points";
var ENTRY_TYPE_LINE2 = "line";
var ERROR_WEBGL_CONTEXT_TYPE4 = "`ObjMtlLoader` expects a `WebGL2RenderingContext`.";
var ERROR_OPTIONS_TYPE3 = "`ObjMtlLoader` expects options as a plain object.";
var ERROR_TEXTURE_UNIT_INDEX_TYPE2 = "`ObjMtlLoader` expects `textureUnitIndex` as a non-negative integer.";
var ERROR_DEFAULT_COLOR_TYPE2 = "`ObjMtlLoader` expects `defaultColor` as `number[]` or `Float32Array`.";
var ERROR_DEFAULT_COLOR_LENGTH2 = "`ObjMtlLoader` expects `defaultColor` to have 3 components.";
var ERROR_LOAD_OPTIONS_TYPE = "`ObjMtlLoader` expects load options as a plain object.";
var ERROR_OBJ_URL_TYPE = "`ObjMtlLoader.loadFromUrls` expects `objUrl` as a string.";
var ERROR_MTL_URL_TYPE = "`ObjMtlLoader.loadFromUrls` expects `mtlUrl` as a string, when provided.";
var ERROR_BASE_URL_TYPE = "`ObjMtlLoader.loadFromUrls` expects `baseUrl` as a string.";
var ERROR_TEXTURE_BASE_URL_TYPE = "`ObjMtlLoader.loadFromUrls` expects `textureBaseUrl` as a string, when provided.";
var ERROR_OBJ_FILE_TYPE = "`ObjMtlLoader.loadFromFiles` expects `objFile` as `File`.";
var ERROR_MTL_FILES_TYPE = "`ObjMtlLoader.loadFromFiles` expects `mtlFiles` as `Map`, when provided.";
var ERROR_ASSET_URL_MAP_TYPE = "`ObjMtlLoader.loadFromFiles` expects `assetUrlMap` as `Map`, when provided.";
var ERROR_FILES_BASE_URL_TYPE = "`ObjMtlLoader.loadFromFiles` expects `baseUrl` as a string.";
var ERROR_FILES_TEXTURE_BASE_URL_TYPE = "`ObjMtlLoader.loadFromFiles` expects `textureBaseUrl` as a string, when provided.";
var WARNING_MTL_MATERIAL_NOT_FOUND_PREFIX = "MTL material not found for usemtl=";
var WARNING_MTL_AVAILABLE_PREFIX = ", available: ";
var WARNING_MTL_AVAILABLE_START = "[";
var WARNING_MTL_AVAILABLE_END = "]";
var WARNING_MTL_AVAILABLE_SEPARATOR = ", ";
var WARNING_MTL_MISSING_DIFFUSE_PREFIX = "MTL diffuse map URL missing for path=";
var WARNING_MTL_MISSING_DIFFUSE_BASE_PREFIX = ", textureBaseUrl=";
var WARNING_MTL_LOAD_FAILED_PREFIX = "Failed to load MTL: ";
var WARNING_MTL_LOAD_FAILED_REASON_PREFIX = ", reason: ";
var WARNING_MTL_LOAD_FAILED_UNKNOWN = "Unknown error";
var WARNING_MTL_AVAILABLE_LIMIT = 5;
var WARNING_KEY_SEPARATOR = "::";
var ERROR_FETCH_FAILED_PREFIX = "Failed to fetch resource: ";
var ObjMtlLoader = class _ObjMtlLoader {
  /**
   * WebGL2 rendering context used to create GPU resources.
   *
   * @type {WebGL2RenderingContext}
   * @private
   */
  #webglContext;
  /**
   * Texture unit index for textured materials.
   *
   * @type {number}
   * @private
   */
  #textureUnitIndex;
  /**
   * Default diffuse color used, when no material info is available.
   *
   * @type {Float32Array}
   * @private
   */
  #defaultColor = new Float32Array(DEFAULT_DIFFUSE_COLOR3);
  /**
   * OBJ parser instance.
   *
   * @type {ObjParser}
   * @private
   */
  #objParser;
  /**
   * MTL parser instance.
   *
   * @type {MtlParser}
   * @private
   */
  #mtlParser;
  /**
   * Geometry builder instance.
   *
   * @type {ObjGeometryBuilder}
   * @private
   */
  #geometryBuilder;
  /**
   * Material factory instance.
   *
   * @type {ObjMaterialFactory}
   * @private
   */
  #materialFactory;
  /**
   * Texture cache shared across materials.
   *
   * @type {MtlTextureCache}
   * @private
   */
  #textureCache;
  /**
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {ObjMtlLoaderOptions} [options]       - Loader options.
   * @throws {TypeError} When inputs are invalid.
   */
  constructor(webglContext, options = {}) {
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE4);
    }
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(ERROR_OPTIONS_TYPE3);
    }
    const {
      textureUnitIndex = DEFAULT_TEXTURE_UNIT_INDEX2,
      defaultColor
    } = options;
    if (!Number.isInteger(textureUnitIndex) || textureUnitIndex < ZERO_VALUE4) {
      throw new TypeError(ERROR_TEXTURE_UNIT_INDEX_TYPE2);
    }
    if (defaultColor !== void 0) {
      if (!Array.isArray(defaultColor) && !(defaultColor instanceof Float32Array)) {
        throw new TypeError(ERROR_DEFAULT_COLOR_TYPE2);
      }
      if (defaultColor.length !== COLOR_COMPONENT_COUNT5) {
        throw new TypeError(ERROR_DEFAULT_COLOR_LENGTH2);
      }
      this.#defaultColor.set(defaultColor);
    }
    this.#webglContext = webglContext;
    this.#textureUnitIndex = textureUnitIndex;
    this.#textureCache = new MtlTextureCache(this.#webglContext);
    this.#objParser = new ObjParser();
    this.#mtlParser = new MtlParser();
    this.#geometryBuilder = new ObjGeometryBuilder(this.#webglContext);
    this.#materialFactory = new ObjMaterialFactory(this.#webglContext, {
      textureUnitIndex: this.#textureUnitIndex,
      defaultColor: this.#defaultColor,
      textureCache: this.#textureCache
    });
  }
  /**
   * Loads the OBJ/MTL assets from URLs and creates the meshes.
   *
   * @param {ObjMtlLoadFromUrlsOptions} options - Load options.
   * @returns {Promise<ObjMtlLoadResult>}
   * @throws {TypeError} When options are invalid.
   */
  async loadFromUrls(options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(ERROR_LOAD_OPTIONS_TYPE);
    }
    const {
      objUrl,
      mtlUrl,
      baseUrl = DEFAULT_BASE_URL,
      textureBaseUrl
    } = options;
    if (typeof objUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_OBJ_URL_TYPE);
    }
    if (mtlUrl !== void 0 && typeof mtlUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_MTL_URL_TYPE);
    }
    if (typeof baseUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_BASE_URL_TYPE);
    }
    if (textureBaseUrl !== void 0 && typeof textureBaseUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_TEXTURE_BASE_URL_TYPE);
    }
    const objText = await _ObjMtlLoader.#fetchText(objUrl);
    const objData = this.#objParser.parse(objText);
    const resolvedBaseUrl = baseUrl || _ObjMtlLoader.#getBasePath(objUrl);
    const mtlData = /* @__PURE__ */ new Map();
    const mtlBaseUrl = baseUrl || resolvedBaseUrl;
    if (mtlUrl) {
      const resolvedMtlUrl = _ObjMtlLoader.#resolvePath(mtlBaseUrl, mtlUrl);
      try {
        const mtlText = await _ObjMtlLoader.#fetchText(resolvedMtlUrl);
        const parsedMtl = this.#mtlParser.parse(mtlText);
        for (const [name, material] of parsedMtl.entries()) {
          mtlData.set(name, material);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : WARNING_MTL_LOAD_FAILED_UNKNOWN;
        console.warn(`${WARNING_MTL_LOAD_FAILED_PREFIX}${resolvedMtlUrl}${WARNING_MTL_LOAD_FAILED_REASON_PREFIX}${errorMessage}`);
      }
    }
    if (!mtlUrl && objData.materialLibraries.length > ZERO_VALUE4) {
      for (const library of objData.materialLibraries) {
        if (!library) {
          continue;
        }
        const resolvedMtlUrl = _ObjMtlLoader.#resolvePath(resolvedBaseUrl, library);
        try {
          const mtlText = await _ObjMtlLoader.#fetchText(resolvedMtlUrl);
          const parsedMtl = this.#mtlParser.parse(mtlText);
          for (const [name, material] of parsedMtl.entries()) {
            mtlData.set(name, material);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : WARNING_MTL_LOAD_FAILED_UNKNOWN;
          console.warn(`${WARNING_MTL_LOAD_FAILED_PREFIX}${resolvedMtlUrl}${WARNING_MTL_LOAD_FAILED_REASON_PREFIX}${errorMessage}`);
        }
      }
    }
    const resolvedTextureBase = textureBaseUrl || resolvedBaseUrl;
    return this.#buildMeshes(objData, mtlData, resolvedTextureBase);
  }
  /**
   * Loads OBJ/MTL assets from the local `File` objects.
   *
   * @param {ObjMtlLoadFromFilesOptions} options - Load options.
   * @returns {Promise<ObjMtlLoadResult>}        - Promise, that resolves with the created scene root and all created assets.
   * @throws {TypeError} When options are invalid.
   */
  async loadFromFiles(options = {}) {
    if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
      throw new TypeError(ERROR_LOAD_OPTIONS_TYPE);
    }
    const {
      objFile,
      mtlFiles = /* @__PURE__ */ new Map(),
      assetUrlMap,
      baseUrl = DEFAULT_BASE_URL,
      textureBaseUrl
    } = options;
    if (!(objFile instanceof File)) {
      throw new TypeError(ERROR_OBJ_FILE_TYPE);
    }
    if (!(mtlFiles instanceof Map)) {
      throw new TypeError(ERROR_MTL_FILES_TYPE);
    }
    if (assetUrlMap !== void 0 && !(assetUrlMap instanceof Map)) {
      throw new TypeError(ERROR_ASSET_URL_MAP_TYPE);
    }
    if (typeof baseUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_FILES_BASE_URL_TYPE);
    }
    if (textureBaseUrl !== void 0 && typeof textureBaseUrl !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      throw new TypeError(ERROR_FILES_TEXTURE_BASE_URL_TYPE);
    }
    const objText = await objFile.text();
    const objData = this.#objParser.parse(objText);
    const resolvedBaseUrl = baseUrl || DEFAULT_BASE_URL;
    const mtlData = /* @__PURE__ */ new Map();
    for (const library of objData.materialLibraries) {
      const mtlFile = _ObjMtlLoader.#getFileFromMap(mtlFiles, library);
      if (!mtlFile) {
        continue;
      }
      const mtlText = await mtlFile.text();
      const parsedMtl = this.#mtlParser.parse(mtlText);
      for (const [name, material] of parsedMtl.entries()) {
        mtlData.set(name, material);
      }
    }
    const resolvedTextureBase = textureBaseUrl || resolvedBaseUrl;
    return this.#buildMeshes(objData, mtlData, resolvedTextureBase, assetUrlMap);
  }
  /**
   * Fetches text content by URL.
   *
   * @param {string} url        - URL to fetch.
   * @returns {Promise<string>} - Promise, that resolves with the response body as text.
   * @throws {Error} When the fetch fails.
   * @private
   */
  static async #fetchText(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(ERROR_FETCH_FAILED_PREFIX + url);
    }
    return response.text();
  }
  /**
   * Creates meshes for parsed OBJ/MTL data.
   *
   * @param {Object} objData                    - Parsed OBJ data.
   * @param {Map<string, Object>} mtlData       - Parsed MTL data.
   * @param {string} textureBaseUrl             - Base URL for textures.
   * @param {Map<string, string>} [assetUrlMap] - Asset URL override map.
   * @returns {Promise<ObjMtlLoadResult>}       - Promise, that resolves with the created root object and all created assets.
   * @private
   */
  async #buildMeshes(objData, mtlData, textureBaseUrl, assetUrlMap) {
    const buildResult = this.#geometryBuilder.build(objData);
    const root = buildResult.root;
    const meshes = [];
    const geometries = buildResult.geometries;
    const materials = [];
    const textures = [];
    const missingMaterialWarnings = /* @__PURE__ */ new Set();
    const missingDiffuseWarnings = /* @__PURE__ */ new Set();
    const availableMaterials = Array.from(mtlData.keys());
    const availablePreview = availableMaterials.slice(ZERO_VALUE4, WARNING_MTL_AVAILABLE_LIMIT);
    for (const entry of buildResult.entries) {
      const materialDefinition = mtlData.get(entry.materialName) || null;
      const textureUrls = _ObjMtlLoader.#resolveTextureUrls(materialDefinition, textureBaseUrl, assetUrlMap);
      if (!materialDefinition && !missingMaterialWarnings.has(entry.materialName)) {
        missingMaterialWarnings.add(entry.materialName);
        const availableList = availablePreview.join(WARNING_MTL_AVAILABLE_SEPARATOR);
        console.warn(
          "%s%s%s%s%s%s",
          WARNING_MTL_MATERIAL_NOT_FOUND_PREFIX,
          entry.materialName,
          WARNING_MTL_AVAILABLE_PREFIX,
          WARNING_MTL_AVAILABLE_START,
          availableList,
          WARNING_MTL_AVAILABLE_END
        );
      }
      if (materialDefinition && materialDefinition.diffuseMap && (!textureUrls || !textureUrls.diffuse)) {
        const warnKey = materialDefinition.diffuseMap.path + WARNING_KEY_SEPARATOR + textureBaseUrl;
        if (!missingDiffuseWarnings.has(warnKey)) {
          missingDiffuseWarnings.add(warnKey);
          console.warn(
            "%s%s%s%s",
            WARNING_MTL_MISSING_DIFFUSE_PREFIX,
            materialDefinition.diffuseMap.path,
            WARNING_MTL_MISSING_DIFFUSE_BASE_PREFIX,
            textureBaseUrl
          );
        }
      }
      if (entry.entryType === ENTRY_TYPE_MESH2) {
        const material = await this.#materialFactory.createMaterial(
          materialDefinition,
          textureUrls,
          textures,
          entry.usesVertexColors
        );
        const mesh = new Mesh(entry.geometry, material);
        entry.parent.add(mesh);
        meshes.push(mesh);
        materials.push(material);
        continue;
      }
      if (entry.entryType === ENTRY_TYPE_POINTS2) {
        const color = materialDefinition ? materialDefinition.diffuseColor : this.#defaultColor;
        const material = new PointsMaterial(this.#webglContext, { color });
        material.setOpacity(materialDefinition ? materialDefinition.opacity : DEFAULT_OPACITY3);
        const points = new Mesh(entry.geometry, material);
        entry.parent.add(points);
        meshes.push(points);
        materials.push(material);
        continue;
      }
      if (entry.entryType === ENTRY_TYPE_LINE2) {
        const color = materialDefinition ? materialDefinition.diffuseColor : this.#defaultColor;
        const material = new SolidColorMaterial(this.#webglContext, { color });
        material.setOpacity(materialDefinition ? materialDefinition.opacity : DEFAULT_OPACITY3);
        const line = new Mesh(entry.geometry, material);
        entry.parent.add(line);
        meshes.push(line);
        materials.push(material);
      }
    }
    return {
      root,
      meshes,
      geometries,
      materials,
      textures
    };
  }
  /**
   * Resolves an asset path using an override map, when provided.
   *
   * @param {string} baseUrl                    - Base URL.
   * @param {string} path                       - Asset path.
   * @param {Map<string, string>} [assetUrlMap] - Asset URL map.
   * @returns {string}                          - Asset URL resolved from `assetUrlMap`, when matched - otherwise resolved against `baseUrl`.
   * @private
   */
  static #resolveAssetUrl(baseUrl, path, assetUrlMap) {
    if (assetUrlMap instanceof Map) {
      const normalized = _ObjMtlLoader.#normalizePath(path);
      if (assetUrlMap.has(normalized)) {
        return assetUrlMap.get(normalized);
      }
      const basename = _ObjMtlLoader.#getBasename(normalized);
      if (basename && assetUrlMap.has(basename)) {
        return assetUrlMap.get(basename);
      }
    }
    const resolved = _ObjMtlLoader.#resolvePath(baseUrl, path);
    if (assetUrlMap instanceof Map) {
      const normalizedResolved = _ObjMtlLoader.#normalizePath(resolved);
      if (assetUrlMap.has(normalizedResolved)) {
        return assetUrlMap.get(normalizedResolved);
      }
      const basenameResolved = _ObjMtlLoader.#getBasename(normalizedResolved);
      if (basenameResolved && assetUrlMap.has(basenameResolved)) {
        return assetUrlMap.get(basenameResolved);
      }
    }
    return resolved;
  }
  /**
   * Resolves a base path from a URL string.
   *
   * @param {string} url - Input URL.
   * @returns {string}   - Base URL path or an empty string, when no slash is present.
   * @private
   */
  static #getBasePath(url) {
    const lastSlashIndex = url.lastIndexOf(PATH_SEPARATOR2);
    if (lastSlashIndex === NOT_FOUND_INDEX3) {
      return DEFAULT_BASE_URL;
    }
    return url.slice(ZERO_VALUE4, lastSlashIndex + BASE_PATH_SLICE_OFFSET);
  }
  /**
   * Resolves a relative path against a base URL.
   *
   * @param {string} baseUrl - Base URL.
   * @param {string} path    - Path to resolve.
   * @returns {string}       - Resolved URL string, absolute paths are returned as-is - otherwise resolved against `baseUrl`.
   * @private
   */
  static #resolvePath(baseUrl, path) {
    const normalizedBase = _ObjMtlLoader.#normalizePath(baseUrl);
    const normalizedPath = _ObjMtlLoader.#normalizePath(path);
    if (!normalizedPath) {
      return normalizedBase;
    }
    if (ABSOLUTE_URL_REGEX.test(normalizedPath) || normalizedPath.startsWith(PATH_SEPARATOR2)) {
      return normalizedPath;
    }
    if (!normalizedBase) {
      return normalizedPath;
    }
    const baseForCompare = _ObjMtlLoader.#stripDotSlashPrefix(normalizedBase);
    const pathForCompare = _ObjMtlLoader.#stripDotSlashPrefix(normalizedPath);
    if (baseForCompare && pathForCompare) {
      const baseWithSeparator = baseForCompare.endsWith(PATH_SEPARATOR2) ? baseForCompare : baseForCompare + PATH_SEPARATOR2;
      if (pathForCompare === baseForCompare || pathForCompare.startsWith(baseWithSeparator)) {
        return normalizedPath;
      }
    }
    if (normalizedBase.endsWith(PATH_SEPARATOR2) || normalizedPath.startsWith(PATH_SEPARATOR2)) {
      return normalizedBase + normalizedPath;
    }
    return normalizedBase + PATH_SEPARATOR2 + normalizedPath;
  }
  /**
   * Removes a leading `./` prefix from a normalized path.
   *
   * @param {string} path - Normalized path to sanitize.
   * @returns {string}    - Path without a leading `./` prefix.
   * @private
   */
  static #stripDotSlashPrefix(path) {
    if (path.startsWith(DOT_SLASH_PREFIX)) {
      return path.slice(DOT_SLASH_PREFIX.length);
    }
    return path;
  }
  /**
   * Normalizes a path string by: trimming, unquoting and deduplicating the relative slashes.
   *
   * @param {string} path - Input path.
   * @returns {string}    - Normalized path string.
   * @private
   */
  static #normalizePath(path) {
    if (typeof path !== ECMASCRIPT_TYPEOF_RESULTS.STRING) {
      return EMPTY_STRING4;
    }
    let normalized = path.trim();
    if (normalized.startsWith(QUOTE_TOKEN4) && normalized.endsWith(QUOTE_TOKEN4) && normalized.length > SECOND_INDEX6) {
      normalized = normalized.slice(SECOND_INDEX6, normalized.length - SECOND_INDEX6);
    }
    if (normalized.includes(BACKSLASH_SEPARATOR)) {
      normalized = normalized.replace(BACKSLASH_REGEX2, PATH_SEPARATOR2);
    }
    if (!ABSOLUTE_URL_REGEX.test(normalized) && !normalized.startsWith(PATH_SEPARATOR2)) {
      normalized = normalized.replace(MULTIPLE_SLASHES_REGEX, PATH_SEPARATOR2);
    }
    return normalized.trim();
  }
  /**
   * Resolves texture URLs for all supported maps.
   *
   * @param {Object | null} definition          - Parsed material definition.
   * @param {string} textureBaseUrl             - Base URL for textures.
   * @param {Map<string, string>} [assetUrlMap] - Asset URL override map.
   * @returns {Object | null}                   - Map of resolved URLs.
   * @private
   */
  static #resolveTextureUrls(definition, textureBaseUrl, assetUrlMap) {
    if (!definition) {
      return null;
    }
    return {
      diffuse: definition.diffuseMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.diffuseMap.path, assetUrlMap) : null,
      ambient: definition.ambientMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.ambientMap.path, assetUrlMap) : null,
      specular: definition.specularMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.specularMap.path, assetUrlMap) : null,
      alpha: definition.alphaMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.alphaMap.path, assetUrlMap) : null,
      bump: definition.bumpMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.bumpMap.path, assetUrlMap) : null,
      displacement: definition.displacementMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.displacementMap.path, assetUrlMap) : null,
      reflection: definition.reflectionMap ? _ObjMtlLoader.#resolveAssetUrl(textureBaseUrl, definition.reflectionMap.path, assetUrlMap) : null
    };
  }
  /**
   * Returns a basename for the path.
   *
   * @param {string} path - Normalized path.
   * @returns {string}    - Basename, or empty string when not available.
   * @private
   */
  static #getBasename(path) {
    if (!path) {
      return EMPTY_STRING4;
    }
    const index = path.lastIndexOf(PATH_SEPARATOR2);
    if (index === NOT_FOUND_INDEX3) {
      return path;
    }
    return path.slice(index + BASE_PATH_SLICE_OFFSET);
  }
  /**
   * Returns a file entry from map using the normalized path or basename.
   *
   * @param {Map<string, File>} fileMap - File map.
   * @param {string} path               - File path.
   * @returns {File | null}             - Matched file entry by normalized path or basename or `null`, when not found.
   * @private
   */
  static #getFileFromMap(fileMap, path) {
    if (!fileMap || !path) {
      return null;
    }
    const normalized = _ObjMtlLoader.#normalizePath(path);
    if (fileMap.has(normalized)) {
      return fileMap.get(normalized);
    }
    const basenameIndex = normalized.lastIndexOf(PATH_SEPARATOR2);
    const basename = basenameIndex === NOT_FOUND_INDEX3 ? normalized : normalized.slice(basenameIndex + BASE_PATH_SLICE_OFFSET);
    if (fileMap.has(basename)) {
      return fileMap.get(basename);
    }
    return null;
  }
};

// core/debug/fps-counter.js
var DEFAULT_LABEL = "performance";
var DEFAULT_UPDATE_INTERVAL_MS = 250;
var DEFAULT_SMOOTHING_FACTOR = 0.15;
var MIN_UPDATE_INTERVAL_MS = 16;
var MIN_NORMALIZED = 0;
var MAX_NORMALIZED = 1;
var DEFAULT_GOOD_FPS_THRESHOLD = 55;
var DEFAULT_OK_FPS_THRESHOLD = 30;
var DIV_TAG_NAME = "div";
var PLACEHOLDER_TEXT = "--";
var FPS_ROW_LABEL = "FPS";
var FRAME_TIME_ROW_LABEL = "MS";
var MILLISECONDS_PER_SECOND = 1e3;
var MIN_DENOMINATOR = 1;
var NON_NEGATIVE_MIN = 0;
var INITIAL_FRAMES_SINCE_LAST_UPDATE = 0;
var INITIAL_ACCUMULATED_FRAME_TIME_MS = 0;
var FRAMES_INCREMENT = 1;
var FPS_FALLBACK_VALUE = 0;
var FRAME_TIME_DECIMAL_PLACES = 1;
var ARIA_ROLE_STATUS = "status";
var ARIA_LIVE_POLITE = "polite";
var ROOT_CLASS = "gwFpsCounter";
var STATE_CLASS_GOOD = "gwFpsCounter-good";
var STATE_CLASS_OK = "gwFpsCounter-ok";
var STATE_CLASS_BAD = "gwFpsCounter-bad";
var HEADER_CLASS = "gwFpsCounterHeader";
var ROW_CLASS = "gwFpsCounterRow";
var ROW_LABEL_CLASS = "gwFpsCounterRowLabel";
var ROW_VALUE_CLASS = "gwFpsCounterRowValue";
var UNINITIALIZED_NUMBER = -1;
var DEFAULT_SHOW_FRAME_TIME = true;
var FpsCounter = class _FpsCounter {
  /**
   * Root DOM element.
   *
   * @type {HTMLElement}
   * @private
   */
  #domElement;
  /**
   * DOM element, that shows the FPS value.
   *
   * @type {HTMLElement}
   * @private
   */
  #fpsValueElement;
  /**
   * DOM element, that shows the frame time value (ms).
   *
   * @type {HTMLElement | null}
   * @private
   */
  #frameTimeValueElement;
  /**
   * DOM refresh interval in milliseconds.
   *
   * @type {number}
   * @private
   */
  #updateIntervalMs;
  /**
   * Exponential smoothing factor in [0..1].
   *
   * @type {number}
   * @private
   */
  #smoothingFactor;
  /**
   * When true, frame time (ms) is displayed.
   *
   * @type {boolean}
   * @private
   */
  #showFrameTime;
  /**
   * FPS value considered `good`.
   *
   * @type {number}
   * @private
   */
  #goodFpsThreshold;
  /**
   * FPS value considered `ok`.
   *
   * @type {number}
   * @private
   */
  #okFpsThreshold;
  /**
   * Frame start timestamp (ms).
   *
   * @type {number}
   * @private
   */
  #frameStartTimeMs = UNINITIALIZED_NUMBER;
  /**
   * Timestamp (ms) of the last DOM refresh.
   *
   * @type {number}
   * @private
   */
  #lastUpdateTimeMs = UNINITIALIZED_NUMBER;
  /**
   * Number of frames since the last DOM refresh.
   *
   * @type {number}
   * @private
   */
  #framesSinceLastUpdate = INITIAL_FRAMES_SINCE_LAST_UPDATE;
  /**
   * Accumulated frame time in milliseconds since the last DOM refresh.
   *
   * @type {number}
   * @private
   */
  #accumulatedFrameTimeMs = INITIAL_ACCUMULATED_FRAME_TIME_MS;
  /**
   * Smoothed FPS value.
   *
   * @type {number}
   * @private
   */
  #smoothedFps = UNINITIALIZED_NUMBER;
  /**
   * Smoothed frame time (ms).
   *
   * @type {number}
   * @private
   */
  #smoothedFrameTimeMs = UNINITIALIZED_NUMBER;
  /**
   * @param {FpsCounterOptions} [options] - Counter options.
   */
  constructor(options = {}) {
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError("`FpsCounter` expects an options object (plain object).");
    }
    const {
      label = DEFAULT_LABEL,
      updateIntervalMs = DEFAULT_UPDATE_INTERVAL_MS,
      smoothingFactor = DEFAULT_SMOOTHING_FACTOR,
      showFrameTime = DEFAULT_SHOW_FRAME_TIME,
      goodFpsThreshold = DEFAULT_GOOD_FPS_THRESHOLD,
      okFpsThreshold = DEFAULT_OK_FPS_THRESHOLD
    } = options;
    if (typeof label !== "string") {
      throw new TypeError("`FpsCounter` option `label` must be a string.");
    }
    if (typeof updateIntervalMs !== "number" || updateIntervalMs < MIN_UPDATE_INTERVAL_MS) {
      throw new RangeError(`\`FpsCounter\` option \`updateIntervalMs\` must be a number >= ${MIN_UPDATE_INTERVAL_MS}.`);
    }
    if (typeof smoothingFactor !== "number" || smoothingFactor < MIN_NORMALIZED || smoothingFactor > MAX_NORMALIZED) {
      throw new RangeError("`FpsCounter` option `smoothingFactor` must be a number in [0..1].");
    }
    if (typeof showFrameTime !== "boolean") {
      throw new TypeError("`FpsCounter` option `showFrameTime` must be a boolean.");
    }
    if (typeof goodFpsThreshold !== "number" || goodFpsThreshold <= NON_NEGATIVE_MIN) {
      throw new RangeError("`FpsCounter` option `goodFpsThreshold` must be a positive number.");
    }
    if (typeof okFpsThreshold !== "number" || okFpsThreshold <= NON_NEGATIVE_MIN) {
      throw new RangeError("`FpsCounter` option `okFpsThreshold` must be a positive number.");
    }
    if (okFpsThreshold > goodFpsThreshold) {
      throw new RangeError("`FpsCounter` options must satisfy: `okFpsThreshold <= goodFpsThreshold`.");
    }
    if (typeof document === "undefined") {
      throw new Error("`FpsCounter` requires a browser environment with `document` available.");
    }
    this.#updateIntervalMs = updateIntervalMs;
    this.#smoothingFactor = smoothingFactor;
    this.#showFrameTime = showFrameTime;
    this.#goodFpsThreshold = goodFpsThreshold;
    this.#okFpsThreshold = okFpsThreshold;
    this.#domElement = document.createElement(DIV_TAG_NAME);
    this.#domElement.className = `${ROOT_CLASS} ${STATE_CLASS_GOOD}`;
    this.#domElement.setAttribute("role", ARIA_ROLE_STATUS);
    this.#domElement.setAttribute("aria-live", ARIA_LIVE_POLITE);
    const headerElement = document.createElement(DIV_TAG_NAME);
    headerElement.className = HEADER_CLASS;
    headerElement.textContent = label;
    this.#domElement.appendChild(headerElement);
    const fpsRow = _FpsCounter.#createRow(FPS_ROW_LABEL, PLACEHOLDER_TEXT);
    this.#fpsValueElement = fpsRow.valueElement;
    this.#domElement.appendChild(fpsRow.rowElement);
    if (this.#showFrameTime) {
      const frameTimeRow = _FpsCounter.#createRow(FRAME_TIME_ROW_LABEL, PLACEHOLDER_TEXT);
      this.#frameTimeValueElement = frameTimeRow.valueElement;
      this.#domElement.appendChild(frameTimeRow.rowElement);
    } else {
      this.#frameTimeValueElement = null;
    }
  }
  /** @returns {HTMLElement} */
  get domElement() {
    return this.#domElement;
  }
  /**
   * Marks the beginning of a frame.
   */
  begin() {
    this.#frameStartTimeMs = performance.now();
  }
  /**
   * Marks the end of a frame.
   *
   * @returns {number} - Latest smoothed FPS value.
   */
  end() {
    const nowMs = performance.now();
    const frameStartTimeMs = this.#frameStartTimeMs === UNINITIALIZED_NUMBER ? nowMs : this.#frameStartTimeMs;
    const frameTimeMs = Math.max(NON_NEGATIVE_MIN, nowMs - frameStartTimeMs);
    this.#recordFrame(frameTimeMs, nowMs);
    this.#frameStartTimeMs = nowMs;
    return this.#smoothedFps === UNINITIALIZED_NUMBER ? FPS_FALLBACK_VALUE : this.#smoothedFps;
  }
  /**
   * Updates the counter using a known delta time.
   *
   * @param {number} deltaTimeSeconds - Time since previous frame in seconds.
   */
  update(deltaTimeSeconds) {
    if (typeof deltaTimeSeconds !== "number" || !Number.isFinite(deltaTimeSeconds) || deltaTimeSeconds < NON_NEGATIVE_MIN) {
      throw new TypeError("`FpsCounter.update` expects a non-negative finite number (seconds).");
    }
    const deltaTimeMs = deltaTimeSeconds * MILLISECONDS_PER_SECOND;
    this.#recordFrame(deltaTimeMs, performance.now());
  }
  /**
   * Resets internal counters and UI.
   */
  reset() {
    this.#frameStartTimeMs = UNINITIALIZED_NUMBER;
    this.#lastUpdateTimeMs = UNINITIALIZED_NUMBER;
    this.#framesSinceLastUpdate = INITIAL_FRAMES_SINCE_LAST_UPDATE;
    this.#accumulatedFrameTimeMs = INITIAL_ACCUMULATED_FRAME_TIME_MS;
    this.#smoothedFps = UNINITIALIZED_NUMBER;
    this.#smoothedFrameTimeMs = UNINITIALIZED_NUMBER;
    this.#fpsValueElement.textContent = PLACEHOLDER_TEXT;
    if (this.#frameTimeValueElement) {
      this.#frameTimeValueElement.textContent = PLACEHOLDER_TEXT;
    }
    this.#applyStateClass(STATE_CLASS_GOOD);
  }
  /**
   * Records a single frame measurement.
   *
   * @param {number} frameTimeMs - Frame time in milliseconds.
   * @param {number} nowMs       - Current timestamp in milliseconds.
   * @private
   */
  #recordFrame(frameTimeMs, nowMs) {
    if (this.#lastUpdateTimeMs === UNINITIALIZED_NUMBER) {
      this.#lastUpdateTimeMs = nowMs;
    }
    this.#framesSinceLastUpdate += FRAMES_INCREMENT;
    this.#accumulatedFrameTimeMs += frameTimeMs;
    const elapsedMs = nowMs - this.#lastUpdateTimeMs;
    if (elapsedMs < this.#updateIntervalMs) {
      return;
    }
    const fps = this.#framesSinceLastUpdate * MILLISECONDS_PER_SECOND / Math.max(MIN_DENOMINATOR, elapsedMs);
    const avgFrameTimeMs = this.#accumulatedFrameTimeMs / Math.max(MIN_DENOMINATOR, this.#framesSinceLastUpdate);
    this.#smoothedFps = this.#smoothValue(this.#smoothedFps, fps);
    this.#smoothedFrameTimeMs = this.#smoothValue(this.#smoothedFrameTimeMs, avgFrameTimeMs);
    this.#updateDom();
    this.#lastUpdateTimeMs = nowMs;
    this.#framesSinceLastUpdate = INITIAL_FRAMES_SINCE_LAST_UPDATE;
    this.#accumulatedFrameTimeMs = INITIAL_ACCUMULATED_FRAME_TIME_MS;
  }
  /**
   * @param {number} currentValue - Current smoothed value or `UNINITIALIZED_NUMBER`.
   * @param {number} nextValue    - New measurement.
   * @returns {number}            - Smoothed value computed using exponential moving average.
   * @private
   */
  #smoothValue(currentValue, nextValue) {
    if (currentValue === UNINITIALIZED_NUMBER) {
      return nextValue;
    }
    return currentValue + (nextValue - currentValue) * this.#smoothingFactor;
  }
  /**
   * Updates the UI using current smoothed values.
   *
   * @private
   */
  #updateDom() {
    const fps = this.#smoothedFps;
    const frameTimeMs = this.#smoothedFrameTimeMs;
    this.#fpsValueElement.textContent = String(Math.round(fps));
    if (this.#frameTimeValueElement) {
      this.#frameTimeValueElement.textContent = frameTimeMs.toFixed(FRAME_TIME_DECIMAL_PLACES);
    }
    if (fps >= this.#goodFpsThreshold) {
      this.#applyStateClass(STATE_CLASS_GOOD);
    } else if (fps >= this.#okFpsThreshold) {
      this.#applyStateClass(STATE_CLASS_OK);
    } else {
      this.#applyStateClass(STATE_CLASS_BAD);
    }
  }
  /**
   * Applies one of the state classes to the root element.
   *
   * @param {string} nextStateClass - One of: `STATE_CLASS_GOOD/OK/BAD`.
   * @private
   */
  #applyStateClass(nextStateClass) {
    this.#domElement.classList.remove(STATE_CLASS_GOOD, STATE_CLASS_OK, STATE_CLASS_BAD);
    this.#domElement.classList.add(ROOT_CLASS, nextStateClass);
  }
  /**
   * @param {string} labelText        - Left label string.
   * @param {string} initialValueText - Initial value text.
   * @returns {{ rowElement: HTMLElement, valueElement: HTMLElement }}
   * @private
   */
  static #createRow(labelText, initialValueText) {
    const rowElement = document.createElement(DIV_TAG_NAME);
    rowElement.className = ROW_CLASS;
    const labelElement = document.createElement(DIV_TAG_NAME);
    labelElement.className = ROW_LABEL_CLASS;
    labelElement.textContent = labelText;
    const valueElement = document.createElement(DIV_TAG_NAME);
    valueElement.className = ROW_VALUE_CLASS;
    valueElement.textContent = initialValueText;
    rowElement.appendChild(labelElement);
    rowElement.appendChild(valueElement);
    return { rowElement, valueElement };
  }
};

// core/debug/light-gizmo.js
var DEFAULT_VISIBLE = true;
var ZERO_VALUE5 = 0;
var VISIBLE_OPACITY = 1;
var HIDDEN_OPACITY = 0;
var MARKER_HALF_SIZE = 0.4;
var ARROW_LENGTH = 2;
var ARROW_HEAD_LENGTH = 0.5;
var ARROW_HEAD_HALF_WIDTH = 0.25;
var MARKER_COLOR = new Float32Array([0.35, 0.9, 1]);
var ARROW_COLOR = new Float32Array([1, 0.9, 0.2]);
var ERROR_WEBGL_CONTEXT_TYPE5 = "`LightGizmo` expects `WebGL2RenderingContext`.";
var ERROR_LIGHT_TYPE = "`LightGizmo` expects a `DirectionalLight` instance.";
var ERROR_VISIBLE_TYPE = "`LightGizmo.setVisible` expects a boolean.";
var LightGizmo = class extends Object3D {
  /**
   * Target directional light.
   *
   * @type {DirectionalLight}
   * @private
   */
  #light;
  /**
   * Line materials, used by the gizmo.
   *
   * @type {SolidColorMaterial[]}
   * @private
   */
  #materials = [];
  /**
   * Current visibility state.
   *
   * @type {boolean}
   * @private
   */
  #visible = DEFAULT_VISIBLE;
  /**
   * Creates a new LightGizmo instance.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {DirectionalLight} light              - Target directional light.
   * @throws {TypeError} When the inputs are invalid.
   */
  constructor(webglContext, light) {
    super();
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE5);
    }
    if (!(light instanceof DirectionalLight)) {
      throw new TypeError(ERROR_LIGHT_TYPE);
    }
    this.#light = light;
    this.#buildMarker(webglContext);
    this.#buildArrow(webglContext);
    this.setVisible(DEFAULT_VISIBLE);
  }
  /**
   * Sets gizmo visibility.
   *
   * @param {boolean} visible - Whether the gizmo should be visible.
   * @returns {void}
   * @throws {TypeError} When the visibility flag is invalid.
   */
  setVisible(visible) {
    if (typeof visible !== "boolean") {
      throw new TypeError(ERROR_VISIBLE_TYPE);
    }
    this.#visible = visible;
    const opacity = this.#visible ? VISIBLE_OPACITY : HIDDEN_OPACITY;
    for (const material of this.#materials) {
      material.setOpacity(opacity);
    }
  }
  /**
   * Returns the target directional light.
   *
   * @returns {DirectionalLight} - The directional light instance, tracked by this gizmo.
   */
  get light() {
    return this.#light;
  }
  /**
   * Builds the position marker lines.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @returns {void}
   * @private
   */
  #buildMarker(webglContext) {
    const markerMaterial = new SolidColorMaterial(webglContext, { color: MARKER_COLOR });
    this.#materials.push(markerMaterial);
    const xStart = new Vector3(-MARKER_HALF_SIZE, ZERO_VALUE5, ZERO_VALUE5);
    const xEnd = new Vector3(MARKER_HALF_SIZE, ZERO_VALUE5, ZERO_VALUE5);
    this.add(this.#createLine(webglContext, markerMaterial, [xStart, xEnd]));
    const yStart = new Vector3(ZERO_VALUE5, -MARKER_HALF_SIZE, ZERO_VALUE5);
    const yEnd = new Vector3(ZERO_VALUE5, MARKER_HALF_SIZE, ZERO_VALUE5);
    this.add(this.#createLine(webglContext, markerMaterial, [yStart, yEnd]));
    const zStart = new Vector3(ZERO_VALUE5, ZERO_VALUE5, -MARKER_HALF_SIZE);
    const zEnd = new Vector3(ZERO_VALUE5, ZERO_VALUE5, MARKER_HALF_SIZE);
    this.add(this.#createLine(webglContext, markerMaterial, [zStart, zEnd]));
  }
  /**
   * Builds the direction arrow lines.
   * The arrow points opposite to the shader light direction (where the light shines),
   * while `DirectionalLight.getDirection()` still returns the `towards light` vector.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @returns {void}
   * @private
   */
  #buildArrow(webglContext) {
    const arrowMaterial = new SolidColorMaterial(webglContext, { color: ARROW_COLOR });
    this.#materials.push(arrowMaterial);
    const shaftStart = new Vector3(ZERO_VALUE5, ZERO_VALUE5, ZERO_VALUE5);
    const shaftEnd = new Vector3(ZERO_VALUE5, ZERO_VALUE5, -ARROW_LENGTH);
    this.add(this.#createLine(webglContext, arrowMaterial, [shaftStart, shaftEnd]));
    const headBaseZ = -ARROW_LENGTH + ARROW_HEAD_LENGTH;
    const headLeft = new Vector3(-ARROW_HEAD_HALF_WIDTH, ZERO_VALUE5, headBaseZ);
    const headTip = new Vector3(ZERO_VALUE5, ZERO_VALUE5, -ARROW_LENGTH);
    const headRight = new Vector3(ARROW_HEAD_HALF_WIDTH, ZERO_VALUE5, headBaseZ);
    this.add(this.#createLine(webglContext, arrowMaterial, [headLeft, headTip, headRight]));
  }
  /**
   * Creates a line mesh from positions and adds it to this gizmo.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {SolidColorMaterial} material         - Material to use.
   * @param {Vector3[]} positions                 - Line positions.
   * @returns {Mesh}
   * @private
   */
  #createLine(webglContext, material, positions) {
    const geometry = new PolylineGeometry(webglContext, { positions });
    return new Mesh(geometry, material);
  }
};

// core/debug/transform-gizmo.js
var DEFAULT_VISIBLE2 = true;
var HIDDEN_OPACITY2 = 0;
var PICK_OPACITY = 0;
var AXIS_IDLE_OPACITY = 1;
var AXIS_HOVER_OPACITY = 0.8;
var AXIS_ACTIVE_OPACITY = 1;
var AXIS_INACTIVE_OPACITY = 0.35;
var AXIS_HIDDEN_OPACITY_WHEN_ACTIVE = 0;
var AXIS_LENGTH = 2.5;
var AXIS_HEAD_LENGTH = 0.45;
var AXIS_HEAD_HALF_WIDTH = 0.25;
var AXIS_PICK_THICKNESS = 0.35;
var AXIS_PICK_LENGTH = AXIS_LENGTH;
var AXIS_PICK_CENTER_DIVISOR = 2;
var ZERO_VALUE6 = 0;
var AXIS_X = "x";
var AXIS_Y = "y";
var AXIS_Z = "z";
var AXIS_X_COLOR = new Float32Array([1, 0.4, 0.4]);
var AXIS_Y_COLOR = new Float32Array([0.4, 1, 0.6]);
var AXIS_Z_COLOR = new Float32Array([0.4, 0.6, 1]);
var CENTER_SPHERE_RADIUS = 0.15;
var CENTER_SPHERE_DIAMETER_MULTIPLIER = 2;
var CENTER_SPHERE_DIAMETER = CENTER_SPHERE_RADIUS * CENTER_SPHERE_DIAMETER_MULTIPLIER;
var CENTER_SPHERE_WIDTH_SEGMENTS = 12;
var CENTER_SPHERE_HEIGHT_SEGMENTS = 8;
var CENTER_SPHERE_COLOR = new Float32Array([1, 1, 1]);
var CENTER_SPHERE_OPACITY = 0.8;
var ERROR_WEBGL_CONTEXT_TYPE6 = "`TransformGizmo` expects a `WebGL2RenderingContext`.";
var ERROR_TARGET_TYPE = "`TransformGizmo` expects an `Object3D` target.";
var ERROR_VISIBLE_TYPE2 = "`TransformGizmo.setVisible` expects a boolean.";
var ERROR_AXIS_TYPE = "`TransformGizmo.setActiveAxis` expects (x, y, z) or null.";
var ERROR_HOVER_AXIS_TYPE = "`TransformGizmo.setHoveredAxis` expects (x, y, z) or null.";
var ERROR_AXIS_MESH_TYPE = "`TransformGizmo.getAxisForMesh` expects a `Mesh` instance.";
var ERROR_OPTIONS_TYPE4 = "`TransformGizmo` expects `options` as a plain object.";
var AXIS_DIR_X = [1, 0, 0];
var AXIS_DIR_Y = [0, 1, 0];
var AXIS_DIR_Z = [0, 0, 1];
var AXIS_HEAD_ORTHO_X = AXIS_DIR_Y;
var AXIS_HEAD_ORTHO_Y = AXIS_DIR_X;
var AXIS_HEAD_ORTHO_Z = AXIS_DIR_X;
var TransformGizmo = class extends Object3D {
  /**
   * Target object, that the gizmo follows.
   *
   * @type {Object3D}
   * @private
   */
  #targetObject;
  /**
   * Materials used by the axis lines.
   *
   * @type {Map<string, SolidColorMaterial>}
   * @private
   */
  #axisMaterials = /* @__PURE__ */ new Map();
  /**
   * Pick volume materials (hidden).
   *
   * @type {SolidColorMaterial}
   * @private
   */
  #pickMaterial;
  /**
   * Center sphere material.
   *
   * @type {SolidColorMaterial}
   * @private
   */
  #centerMaterial;
  /**
   * Center sphere mesh.
   *
   * @type {Mesh}
   * @private
   */
  #centerMesh;
  /**
   * Axis pick meshes mapped to axis identifiers.
   *
   * @type {Map<Mesh, string>}
   * @private
   */
  #pickMeshAxisMap = /* @__PURE__ */ new Map();
  /**
   * Current visibility state.
   *
   * @type {boolean}
   * @private
   */
  #visible = DEFAULT_VISIBLE2;
  /**
   * Currently active axis (if any).
   *
   * @type {string | null}
   * @private
   */
  #activeAxis = null;
  /**
   * Currently hovered axis (if any).
   *
   * @type {string | null}
   * @private
   */
  #hoveredAxis = null;
  /**
   * Creates a new TransformGizmo instance.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {Object3D} targetObject               - Target object to attach the gizmo to.
   * @param {Object} [options]                    - Optional settings (reserved for future use).
   * @throws {TypeError} When inputs are invalid.
   */
  constructor(webglContext, targetObject, options = {}) {
    super();
    if (!(webglContext instanceof WebGL2RenderingContext)) {
      throw new TypeError(ERROR_WEBGL_CONTEXT_TYPE6);
    }
    if (!(targetObject instanceof Object3D)) {
      throw new TypeError(ERROR_TARGET_TYPE);
    }
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
      throw new TypeError(ERROR_OPTIONS_TYPE4);
    }
    this.#pickMaterial = new SolidColorMaterial(webglContext, { color: AXIS_X_COLOR });
    this.#pickMaterial.setOpacity(PICK_OPACITY);
    this.#buildAxes(webglContext);
    this.#buildCenterSphere(webglContext);
    this.setTarget(targetObject);
    this.setVisible(DEFAULT_VISIBLE2);
  }
  /**
   * Sets gizmo visibility.
   *
   * @param {boolean} visible - Whether the gizmo should be visible.
   * @returns {void}
   * @throws {TypeError} When the visibility flag is invalid.
   */
  setVisible(visible) {
    if (typeof visible !== "boolean") {
      throw new TypeError(ERROR_VISIBLE_TYPE2);
    }
    this.#visible = visible;
    this.#applyAxisVisuals();
  }
  /**
   * Returns current visibility state.
   *
   * @returns {boolean} - The current visibility state of the gizmo.
   */
  isVisible() {
    return this.#visible;
  }
  /**
   * Updates the gizmo target and reparents this object.
   *
   * @param {Object3D} targetObject - Target object to attach the gizmo to.
   * @returns {void}
   * @throws {TypeError} When the target object is invalid.
   */
  setTarget(targetObject) {
    if (!(targetObject instanceof Object3D)) {
      throw new TypeError(ERROR_TARGET_TYPE);
    }
    if (this.parent) {
      this.parent.remove(this);
    }
    this.#targetObject = targetObject;
    this.#targetObject.add(this);
  }
  /**
   * Returns the currently active axis (if set).
   *
   * @returns {string | null} - The currently active axis id (x, y, z) or null, if no axis is active.
   */
  getActiveAxis() {
    return this.#activeAxis;
  }
  /**
   * Sets the active axis identifier.
   *
   * @param {string | null} axis - Axis id (x, y, z) or null.
   * @returns {void}
   * @throws {TypeError} When the axis value is invalid.
   */
  setActiveAxis(axis) {
    if (axis !== null && axis !== AXIS_X && axis !== AXIS_Y && axis !== AXIS_Z) {
      throw new TypeError(ERROR_AXIS_TYPE);
    }
    if (this.#activeAxis !== null && axis !== null && axis !== this.#activeAxis) {
      return;
    }
    this.#activeAxis = axis;
    this.#applyAxisVisuals();
  }
  /**
   * Sets the hovered axis identifier.
   *
   * @param {string | null} axis - Axis id (x, y, z) or null.
   * @returns {void}
   * @throws {TypeError} When the axis value is invalid.
   */
  setHoveredAxis(axis) {
    if (axis !== null && axis !== AXIS_X && axis !== AXIS_Y && axis !== AXIS_Z) {
      throw new TypeError(ERROR_HOVER_AXIS_TYPE);
    }
    if (this.#activeAxis !== null) {
      return;
    }
    this.#hoveredAxis = axis;
    this.#applyAxisVisuals();
  }
  /**
   * Clears hovered/active state and restores the default visuals.
   *
   * @returns {void}
   */
  clearState() {
    this.#hoveredAxis = null;
    this.#activeAxis = null;
    this.#applyAxisVisuals();
  }
  /**
   * Returns the axis identifier for a pick mesh.
   *
   * @param {Mesh} mesh       - Pick the mesh instance.
   * @returns {string | null} - The axis id (x, y, z) for the provided pick mesh or null, if the mesh is not mapped to an axis.
   * @throws {TypeError} When the mesh input is invalid.
   */
  getAxisForMesh(mesh) {
    if (!(mesh instanceof Mesh)) {
      throw new TypeError(ERROR_AXIS_MESH_TYPE);
    }
    return this.#pickMeshAxisMap.get(mesh) ?? null;
  }
  /**
   * Builds the axes lines and arrow heads.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @returns {void}
   * @private
   */
  #buildAxes(webglContext) {
    this.#buildAxisX(webglContext);
    this.#buildAxisY(webglContext);
    this.#buildAxisZ(webglContext);
  }
  /**
   * Builds the center sphere marker.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @returns {void}
   * @private
   */
  #buildCenterSphere(webglContext) {
    const geometry = new SphereGeometry(webglContext, {
      width: CENTER_SPHERE_DIAMETER,
      height: CENTER_SPHERE_DIAMETER,
      depth: CENTER_SPHERE_DIAMETER,
      widthSegments: CENTER_SPHERE_WIDTH_SEGMENTS,
      heightSegments: CENTER_SPHERE_HEIGHT_SEGMENTS
    });
    const material = new SolidColorMaterial(webglContext, { color: CENTER_SPHERE_COLOR });
    material.setOpacity(CENTER_SPHERE_OPACITY);
    const mesh = new Mesh(geometry, material);
    this.#centerMaterial = material;
    this.#centerMesh = mesh;
    this.add(mesh);
  }
  /**
   * Builds a single axis line, arrow head and pick volume.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {string} axis                         - Axis identifier.
   * @param {Float32Array} color                  - Axis color.
   * @param {number[]} dir                        - Unit axis direction (X/Y/Z).
   * @param {number[]} headOrtho                  - Unit orthogonal direction for arrow head width.
   * @returns {void}
   * @private
   */
  #buildAxis(webglContext, axis, color, dir, headOrtho) {
    const material = new SolidColorMaterial(webglContext, { color });
    this.#axisMaterials.set(axis, material);
    const start = new Vector3(ZERO_VALUE6, ZERO_VALUE6, ZERO_VALUE6);
    const end = new Vector3(
      dir[0] * AXIS_LENGTH,
      dir[1] * AXIS_LENGTH,
      dir[2] * AXIS_LENGTH
    );
    this.add(this.#createLine(webglContext, material, [start, end]));
    const headBaseLength = AXIS_LENGTH - AXIS_HEAD_LENGTH;
    const headBase = new Vector3(
      dir[0] * headBaseLength,
      dir[1] * headBaseLength,
      dir[2] * headBaseLength
    );
    const headTip = new Vector3(
      dir[0] * AXIS_LENGTH,
      dir[1] * AXIS_LENGTH,
      dir[2] * AXIS_LENGTH
    );
    const headLeft = new Vector3(
      headBase.x + headOrtho[0] * -AXIS_HEAD_HALF_WIDTH,
      headBase.y + headOrtho[1] * -AXIS_HEAD_HALF_WIDTH,
      headBase.z + headOrtho[2] * -AXIS_HEAD_HALF_WIDTH
    );
    const headRight = new Vector3(
      headBase.x + headOrtho[0] * AXIS_HEAD_HALF_WIDTH,
      headBase.y + headOrtho[1] * AXIS_HEAD_HALF_WIDTH,
      headBase.z + headOrtho[2] * AXIS_HEAD_HALF_WIDTH
    );
    this.add(this.#createLine(webglContext, material, [headLeft, headTip, headRight]));
    this.#addPickMesh(webglContext, axis);
  }
  #buildAxisX(webglContext) {
    this.#buildAxis(webglContext, AXIS_X, AXIS_X_COLOR, AXIS_DIR_X, AXIS_HEAD_ORTHO_X);
  }
  #buildAxisY(webglContext) {
    this.#buildAxis(webglContext, AXIS_Y, AXIS_Y_COLOR, AXIS_DIR_Y, AXIS_HEAD_ORTHO_Y);
  }
  #buildAxisZ(webglContext) {
    this.#buildAxis(webglContext, AXIS_Z, AXIS_Z_COLOR, AXIS_DIR_Z, AXIS_HEAD_ORTHO_Z);
  }
  /**
   * Adds a pick mesh for the given axis.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {string} axis                         - Axis identifier.
   * @returns {void}
   * @private
   */
  #addPickMesh(webglContext, axis) {
    const geometry = new BoxGeometry(webglContext, {
      width: axis === AXIS_X ? AXIS_PICK_LENGTH : AXIS_PICK_THICKNESS,
      height: axis === AXIS_Y ? AXIS_PICK_LENGTH : AXIS_PICK_THICKNESS,
      depth: axis === AXIS_Z ? AXIS_PICK_LENGTH : AXIS_PICK_THICKNESS
    });
    const mesh = new Mesh(geometry, this.#pickMaterial, { ownsMaterial: false });
    switch (axis) {
      case AXIS_X:
        mesh.position.x = AXIS_PICK_LENGTH / AXIS_PICK_CENTER_DIVISOR;
        break;
      case AXIS_Y:
        mesh.position.y = AXIS_PICK_LENGTH / AXIS_PICK_CENTER_DIVISOR;
        break;
      case AXIS_Z:
        mesh.position.z = AXIS_PICK_LENGTH / AXIS_PICK_CENTER_DIVISOR;
        break;
      default:
        throw new Error(`Unknown axis: ${axis}`);
    }
    this.add(mesh);
    this.#pickMeshAxisMap.set(mesh, axis);
  }
  /**
   * Creates a line mesh from positions.
   *
   * @param {WebGL2RenderingContext} webglContext - WebGL2 rendering context.
   * @param {SolidColorMaterial} material         - Material to use.
   * @param {Vector3[]} positions                 - Line positions.
   * @returns {Mesh}                              - A new line object, built from the provided positions and material.
   * @private
   */
  #createLine(webglContext, material, positions) {
    const geometry = new PolylineGeometry(webglContext, { positions });
    return new Mesh(geometry, material);
  }
  /**
   * Updates the axis materials based on current hover/active state.
   *
   * @returns {void}
   * @private
   */
  #applyAxisVisuals() {
    const isVisible = this.#visible;
    const activeAxis = this.#activeAxis;
    const hoveredAxis = this.#hoveredAxis;
    for (const [axis, material] of this.#axisMaterials.entries()) {
      let opacity = HIDDEN_OPACITY2;
      if (isVisible) {
        if (activeAxis) {
          opacity = axis === activeAxis ? AXIS_ACTIVE_OPACITY : AXIS_HIDDEN_OPACITY_WHEN_ACTIVE;
        } else if (hoveredAxis) {
          opacity = axis === hoveredAxis ? AXIS_HOVER_OPACITY : AXIS_INACTIVE_OPACITY;
        } else {
          opacity = AXIS_IDLE_OPACITY;
        }
      }
      material.setOpacity(opacity);
    }
    if (this.#centerMesh && this.#centerMaterial) {
      this.#centerMaterial.setOpacity(isVisible ? CENTER_SPHERE_OPACITY : HIDDEN_OPACITY2);
    }
  }
};

// core/library.js
var GeraWebGL = Object.freeze({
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
var library_default = GeraWebGL;
export {
  GeraWebGL,
  library_default as default
};
//# sourceMappingURL=gerawebgl.js.map
