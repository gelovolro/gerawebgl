import test                      from 'node:test';
import assert                    from 'node:assert/strict';
import { MtlTextureCache }       from '../../../core/loaders/obj-mtl/mtl-texture-cache.js';
import { Texture2DTestFixtures } from '../../helpers/texture2d-test-fixtures.mjs';

class MtlTextureCacheTestFixtures {
    static OTHER_URL = '/textures/other.png';

    static async request(fixture, cache, output, options, url = Texture2DTestFixtures.IMAGE_URL) {
        const previousCount = fixture.images.length;
        const pending       = cache.getTexture(url, output, options);

        if (fixture.images.length > previousCount) {
            Texture2DTestFixtures.completeImage(fixture);
        }

        return pending;
    }
}

test("'MtlTextureCache' should reject an invalid rendering context", async () => {
    await Texture2DTestFixtures.withEnvironment(() => {
        // Arrange
        const context = {};

        // Act & Assert
        assert.throws(() => new MtlTextureCache(context), TypeError);
    });
});

test("'MtlTextureCache.getTexture' should reject invalid input before allocating textures", async () => {
    await Texture2DTestFixtures.withEnvironment(async fixture => {
        // Arrange
        const cache  = new MtlTextureCache(fixture.renderingContext);
        const url    = Texture2DTestFixtures.IMAGE_URL;
        const output = [];

        // Act & Assert
        await assert.rejects(cache.getTexture(null, output), TypeError);
        await assert.rejects(cache.getTexture(url, null), TypeError);

        for (const options of Texture2DTestFixtures.INVALID_OPTIONS) {
            await assert.rejects(cache.getTexture(url, output, options), TypeError);
        }

        await assert.rejects(cache.getTexture(url, output, { clamp: null }), TypeError);
        await assert.rejects(cache.getTexture(url, output, { wrapS: null }), TypeError);
        await assert.rejects(cache.getTexture(url, output, { wrapT: null }), TypeError);

        assert.deepEqual(fixture.createdTextures, []);
        assert.deepEqual(fixture.requests, []);
        assert.deepEqual(output, []);
    });
});

test("'MtlTextureCache.getTexture' should replace a disposed texture and reuse its replacement", async () => {
    await Texture2DTestFixtures.withEnvironment(async fixture => {
        // Arrange
        const cache       = new MtlTextureCache(fixture.renderingContext);
        const url         = Texture2DTestFixtures.IMAGE_URL;
        const firstOutput = [];
        const nextOutput  = [];
        const hitOutput   = [];
        const original    = await MtlTextureCacheTestFixtures.request(fixture, cache, firstOutput);
        const handle      = original.texture;

        // Act
        original.dispose();

        const replacement = await MtlTextureCacheTestFixtures.request(fixture, cache, nextOutput);
        const hit         = await MtlTextureCacheTestFixtures.request(fixture, cache, hitOutput);

        // Assert
        assert.notEqual(replacement, original);
        assert.equal(replacement.isDisposed, false);
        assert.equal(replacement.isLoaded, true);
        assert.notEqual(replacement.texture, handle);
        assert.equal(hit, replacement);

        assert.deepEqual(firstOutput, [original]);
        assert.deepEqual(nextOutput, [replacement]);
        assert.deepEqual(hitOutput, []);

        assert.deepEqual(fixture.requests.map(request => request.url), [url, url]);
        assert.deepEqual(fixture.createdTextures, [handle, replacement.texture]);
        assert.deepEqual(fixture.calls.deleteTexture, [[handle]]);
    });
});

test("'MtlTextureCache.getTexture' should isolate URLs and both wrap modes when replacing a texture", async () => {
    await Texture2DTestFixtures.withEnvironment(async fixture => {
        // Arrange
        const context  = fixture.renderingContext;
        const cache    = new MtlTextureCache(context);
        const output   = [];
        const hits     = [];
        const otherUrl = MtlTextureCacheTestFixtures.OTHER_URL;
        const wrapS    = { wrapS: context.CLAMP_TO_EDGE };
        const wrapT    = { wrapT: context.CLAMP_TO_EDGE };
        const both     = { wrapS: context.CLAMP_TO_EDGE, wrapT: context.CLAMP_TO_EDGE };
        const request  = MtlTextureCacheTestFixtures.request;

        // Act
        const other   = await request(fixture, cache, output, undefined, otherUrl);
        const onlyS   = await request(fixture, cache, output, wrapS);
        const onlyT   = await request(fixture, cache, output, wrapT);
        const clamped = await request(fixture, cache, output, { clamp: true });
        const first   = await request(fixture, cache, output);
        first.dispose();

        const replacement = await request(fixture, cache, output);
        const otherHit    = await request(fixture, cache, hits, undefined, otherUrl);
        const hitS        = await request(fixture, cache, hits, wrapS);
        const hitT        = await request(fixture, cache, hits, wrapT);
        const clampedHit  = await request(fixture, cache, hits, both);

        // Assert
        const expected = [other, onlyS, onlyT, clamped, first, replacement];
        assert.equal(output.length, expected.length);
        expected.forEach((texture, index) => assert.equal(output[index], texture));

        assert.equal(new Set(output).size, output.length);
        assert.notEqual(first, replacement);
        assert.equal(otherHit, other);
        assert.equal(hitS, onlyS);
        assert.equal(hitT, onlyT);
        assert.equal(clampedHit, clamped);
        assert.deepEqual(hits, []);
        assert.equal(fixture.requests.length, output.length);
    });
});

test("'MtlTextureCache.getTexture' should release a failed replacement and allow another attempt", async () => {
    await Texture2DTestFixtures.withEnvironment(async fixture => {
        // Arrange
        const cache    = new MtlTextureCache(fixture.renderingContext);
        const url      = Texture2DTestFixtures.IMAGE_URL;
        const output   = [];
        const original = await MtlTextureCacheTestFixtures.request(fixture, cache, []);
        const handle   = original.texture;
        original.dispose();

        // Act
        const pending          = cache.getTexture(url, output);
        const [, image]        = fixture.images;
        const [, failedHandle] = fixture.createdTextures;
        image.onerror();

        const error              = await pending.catch(reason => reason);
        const outputAfterFailure = output.slice();
        const [[deletedOriginal], [deletedReplacement], ...extraDeletes] = fixture.calls.deleteTexture;

        const retry = await MtlTextureCacheTestFixtures.request(fixture, cache, output);

        // Assert
        assert.ok(error instanceof Error);
        assert.ok(error.message.includes(url));
        assert.deepEqual(outputAfterFailure, []);

        assert.equal(deletedOriginal, handle);
        assert.equal(deletedReplacement, failedHandle);
        assert.deepEqual(extraDeletes, []);

        assert.equal(retry.isLoaded, true);
        assert.equal(retry.isDisposed, false);
        assert.deepEqual(output, [retry]);
    });
});
