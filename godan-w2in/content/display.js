'use strict';

globalThis.LocalDisplay = class LocalDisplay {
  constructor(api) {
    this.api = api;
    this.scale = 1;
    this.pending = [];
    this.timer = null;
    this.next = 0;
  }

  async sync() {
    if (this.pending.length) return;
    const state = await this.api.getState();
    if (!this.pending.length) this.scale = state.scale;
  }

  zoom(factor) {
    const scale = Math.min(5, Math.max(1, this.scale * factor));
    if (scale === 1 && this.scale > 1) return this.reset();
    this.enqueue('zoomBy', scale / this.scale);
    this.scale = scale;
  }

  reset() {
    this.pending.length = 0;
    this.scale = 1;
    this.enqueue('reset');
  }

  enqueue(method, x = 0, y = 0) {
    const last = this.pending.at(-1);
    if (last && last.method === method) {
      if (method === 'zoomBy') last.x *= x;
      else {
        last.x += x;
        last.y += y;
      }
    } else {
      this.pending.push({method, x, y});
    }
    this.schedule();
  }

  schedule() {
    if (this.timer !== null || !this.pending.length) return;
    this.timer = setTimeout(() => this.flush(), Math.max(0, this.next - performance.now()));
  }

  cancel() {
    clearTimeout(this.timer);
    this.timer = null;
    this.pending.length = 0;
  }

  async flush() {
    const item = this.pending[0];
    const clamp = value => Math.max(-1, Math.min(1, value));
    this.next = performance.now() + 40;
    try {
      if (item.method === 'zoomBy') {
        const factor = Math.max(0.5, Math.min(2, item.x));
        await this.api.zoomBy(factor);
        item.x /= factor;
        if (item.x !== 1) return;
      } else if (item.method === 'panBy') {
        await this.api.panBy(clamp(item.x), clamp(item.y));
      } else {
        await this.api.reset();
      }
      if (this.pending[0] === item) this.pending.shift();
    } catch (error) {
      if (error.code === 'RATE_LIMITED') this.next += 100;
      else this.cancel();
    } finally {
      this.timer = null;
      this.schedule();
    }
  }
};
