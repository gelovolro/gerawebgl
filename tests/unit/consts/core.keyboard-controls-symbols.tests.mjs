import test                          from 'node:test';
import assert                        from 'node:assert/strict';
import { KEYBOARD_CONTROLS_SYMBOLS } from '../../../core/constants/keyboard-controls-symbols.js';

class KeyboardControlsSymbolsTestFixtures {
    static EXPECTED_TYPE   = 'symbol';
    static EXPECTED_COUNT  = 3;
    static EXPECTED_FROZEN = true;
}

test("'KeyboardControls' should use distinct symbols for internal overrides and frame validation", () => {
    // Arrange
    const expectedType   = KeyboardControlsSymbolsTestFixtures.EXPECTED_TYPE;
    const expectedCount  = KeyboardControlsSymbolsTestFixtures.EXPECTED_COUNT;
    const expectedFrozen = KeyboardControlsSymbolsTestFixtures.EXPECTED_FROZEN;

    // Act
    const isFrozen    = Object.isFrozen(KEYBOARD_CONTROLS_SYMBOLS);
    const targetKey   = KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION;
    const cameraKey   = KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION;
    const rulesKey    = KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION;
    const uniqueCount = new Set([targetKey, cameraKey, rulesKey]).size;

    // Assert
    assert.equal(isFrozen, expectedFrozen);
    assert.equal(typeof targetKey, expectedType);
    assert.equal(typeof cameraKey, expectedType);
    assert.equal(typeof rulesKey, expectedType);
    assert.equal(uniqueCount, expectedCount);
});

test("'KeyboardControls' should keep internal symbols out of the global symbol registry", () => {
    // Arrange
    const symbols     = Object.values(KEYBOARD_CONTROLS_SYMBOLS);
    const expectedKey = undefined;

    // Act
    const registryKeys = symbols.map((symbol) => Symbol.keyFor(symbol));

    // Assert
    for (const key of registryKeys) {
        assert.equal(key, expectedKey);
    }
});
