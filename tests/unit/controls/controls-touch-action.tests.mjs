import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { OrbitControls }                  from '../../../core/controls/orbit-controls.js';
import { KeyboardControls }               from '../../../core/controls/keyboard-controls.js';
import { Camera }                         from '../../../core/scene/camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { ControlsTestFixtures }           from '../../helpers/controls-test-fixtures.mjs';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';

class ControlsTouchActionTestFixtures {
    static DOM            = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
    static WINDOW_EVENTS  = Object.freeze(['pointermove', 'pointerup', 'pointercancel', 'blur']);
    static ELEMENT_EVENTS = Object.freeze(['pointerdown', 'lostpointercapture', 'wheel', 'contextmenu']);
    static EVENTS         = Object.freeze([...this.WINDOW_EVENTS, ...this.ELEMENT_EVENTS]);

    static create(Controls, element) {
        const camera = new Camera();

        return Controls === OrbitControls
            ? new OrbitControls(camera, element)
            : new KeyboardControls(camera, new Object3D(), element);
    }

    static failRegistration(host, event) {
        const original = host.addEventListener;
        const failure  = new Error(event);

        host.addEventListener = (type, handler, options) => {
            if (type === event) {
                host.addEventListener = original;
                throw failure;
            }

            original.call(host, type, handler, options);
        };

        return failure;
    }

    static listenerCounts(window, element) {
        return this.EVENTS.map(event => window.listenerCount(event) + element.listenerCount(event));
    }
}

for (const First of [OrbitControls, KeyboardControls]) {
    for (const Second of [OrbitControls, KeyboardControls]) {
        for (const reverse of [false, true]) {
            const order = reverse ? 'reverse' : 'creation';

            test(`'${First.name}' and '${Second.name}' should restore touch-action after disposal in ${order} order`, () => {
                ControlsTestFixtures.withEnvironment(env => {
                    // Arrange
                    const dom = ControlsTouchActionTestFixtures.DOM;

                    const element = env.createElement();
                    element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

                    const first = ControlsTouchActionTestFixtures.create(First, element);
                    let second  = null;

                    try {
                        second = ControlsTouchActionTestFixtures.create(Second, element);

                        const earlier = reverse ? second : first;
                        const later   = reverse ? first : second;

                        // Act
                        earlier.dispose();
                        earlier.dispose();

                        const shared = element.style.touchAction;
                        later.dispose();

                        const restored = element.style.touchAction;

                        // Assert
                        assert.equal(shared, dom.DISABLED_TOUCH_ACTION);
                        assert.equal(restored, dom.CUSTOM_TOUCH_ACTION);
                    } finally {
                        first.dispose();
                        second?.dispose();
                    }
                });
            });
        }
    }
}

for (const event of ControlsTouchActionTestFixtures.EVENTS) {
    test(`'OrbitControls' should roll back a failed ${event} subscription and allow another attempt`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const dom      = ControlsTouchActionTestFixtures.DOM;
            const camera   = new Camera();
            const expected = ControlsTouchActionTestFixtures.EVENTS.map(() => dom.NO_LISTENERS);

            const element = env.createElement();
            element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

            const host    = ControlsTouchActionTestFixtures.WINDOW_EVENTS.includes(event) ? env.window : element;
            const failure = ControlsTouchActionTestFixtures.failRegistration(host, event);

            // Act & Assert
            assert.throws(() => new OrbitControls(camera, element), error => error === failure);
            assert.deepEqual(ControlsTouchActionTestFixtures.listenerCounts(env.window, element), expected);
            assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);

            const retry = new OrbitControls(camera, element);
            retry.dispose();

            assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);
            assert.deepEqual(ControlsTouchActionTestFixtures.listenerCounts(env.window, element), expected);
        });
    });
}

test("'OrbitControls' should preserve an existing controller when registration fails", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const dom    = ControlsTouchActionTestFixtures.DOM;
        const camera = new Camera();

        const element = env.createElement();
        element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

        const active = new KeyboardControls(camera, new Object3D(), element);

        try {
            const expected = ControlsTouchActionTestFixtures.listenerCounts(env.window, element);
            const failure  = ControlsTouchActionTestFixtures.failRegistration(element, 'contextmenu');

            // Act & Assert
            assert.throws(() => new OrbitControls(camera, element), error => error === failure);
            assert.deepEqual(ControlsTouchActionTestFixtures.listenerCounts(env.window, element), expected);
            assert.equal(element.style.touchAction, dom.DISABLED_TOUCH_ACTION);
        } finally {
            active.dispose();
        }

        assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);
    });
});

test("'OrbitControls' should restore each element independently", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const dom = ControlsTouchActionTestFixtures.DOM;

        const element = env.createElement();
        element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

        const other = env.createElement();
        const first = new OrbitControls(new Camera(), element);
        let second  = null;

        try {
            second = new OrbitControls(new Camera(), other);

            // Act
            first.dispose();

            const remaining = other.style.touchAction;
            second.dispose();

            // Assert
            assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);
            assert.equal(remaining, dom.DISABLED_TOUCH_ACTION);
            assert.equal(other.style.touchAction, dom.DEFAULT_TOUCH_ACTION);
        } finally {
            first.dispose();
            second?.dispose();
        }
    });
});
