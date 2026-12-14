import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareArenaContact } from '../src/championship/presentation/dataArena/dataArenaPixiScene.js';

function fixture({ border = true, fail = false } = {}) {
  const edgeTexture = {}, pool = [], drawn = [];
  class Container {
    children = [];
    addChild(...nodes) {
      for (const node of nodes) {
        if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
        this.children.push(node);
        node.parent = this;
      }
      return nodes[0];
    }
    destroy(options) {
      this.released = options;
      for (const child of this.children) child.destroyed = true;
    }
  }
  const target = { destroy(release) { this.freed = release; } };
  const PIXI = {
    Container,
    RenderTexture: { create(size) { assert.deepEqual(size, { width: 1, height: 1 }); return target; } },
    TilingSprite: class { constructor(options) { Object.assign(this, options); } }
  };
  const numberLayer = new Container();
  const renderer = { render(frame) {
    assert.equal(frame.target, target);
    assert.equal(frame.clear, true);
    drawn.push({ sample: frame.container, nodes: [...frame.container.children] });
    if (fail) throw Error('render failed');
  } };
  const prepare = () => prepareArenaContact({
    PIXI, renderer, edgeTexture: border ? edgeTexture : null, numberLayer,
    makeText: (word, layer) => layer.addChild({ word }),
    recycle: entry => pool.push(entry)
  });
  return { prepare, edgeTexture, pool, drawn, target, numberLayer };
}

test('first contact primes both real text styles offscreen, pools both and borrows the field edge', () => {
  for (const border of [true, false]) {
    const f = fixture({ border });
    f.prepare();
    assert.equal(f.drawn.length, 1);
    const { sample, nodes } = f.drawn[0];
    assert.equal(nodes.length, border ? 3 : 2);
    if (border) {
      assert.equal(nodes[0].texture, f.edgeTexture);
      assert.ok(nodes[0].destroyed);
    }
    assert.deepEqual(sample.released, { children: true, texture: false, textureSource: false });
    assert.ok(f.target.freed);
    assert.deepEqual(f.pool.map(e => e.word), [false, true]);
    for (const { text, word } of f.pool) {
      assert.equal(text.parent, f.numberLayer);
      assert.equal(text.word, word);
      assert.ok(text.text && !text.destroyed);
    }
  }
});

test('a failed first-contact render releases the temporary target and sprites without populating the pools', () => {
  const f = fixture({ fail: true });
  assert.throws(f.prepare, /render failed/);
  assert.ok(f.target.freed);
  assert.ok(f.drawn[0].nodes.every(n => n.destroyed));
  assert.equal(f.pool.length, 0);
  assert.equal(f.numberLayer.children.length, 0);
});
