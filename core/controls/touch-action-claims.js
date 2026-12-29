import { CONTROLS_DOM }       from '../constants/controls.js';
import { MATH_COMMON_VALUES } from '../constants/math.js';

/**
 * Keeps browser gestures disabled until the last controller releases an element.
 */
export class TouchActionClaims {

    /**
     * Original inline style and active controller count for each element.
     *
     * @type {WeakMap<HTMLElement, {original: string, references: number}>}
     * @private
     */
    static #claims = new WeakMap();

    /**
     * Saves the original style when the first controller attaches.
     *
     * @param {HTMLElement} element - Input element.
     */
    static acquire(element) {
        let claim = TouchActionClaims.#claims.get(element);

        if (!claim) {
            claim = {
                original   : element.style.touchAction,
                references : MATH_COMMON_VALUES.ZERO
            };

            element.style.touchAction = CONTROLS_DOM.TOUCH_ACTION_NONE;
            TouchActionClaims.#claims.set(element, claim);
        }

        claim.references += MATH_COMMON_VALUES.UNIT;
    }

    /**
     * Releases one claim and restores the original style after the last release.
     *
     * @param {HTMLElement} element - Input element with an active claim.
     */
    static release(element) {
        const claim       = TouchActionClaims.#claims.get(element);
        claim.references -= MATH_COMMON_VALUES.UNIT;

        if (claim.references === MATH_COMMON_VALUES.ZERO) {
            element.style.touchAction = claim.original;
            TouchActionClaims.#claims.delete(element);
        }
    }
}
