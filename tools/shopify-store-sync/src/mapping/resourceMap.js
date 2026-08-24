import fs from 'node:fs';
import {writeJson} from '../utils.js';

export class ResourceMap {
  constructor(file) {
    this.file = file;
    this.data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {version: 1, resources: {}};
  }

  get(type, sourceId) { return this.data.resources[type]?.[sourceId] || null; }
  destinationId(type, sourceId) { return this.get(type, sourceId)?.destinationId || null; }

  set(type, sourceId, entry) {
    this.data.resources[type] ||= {};
    this.data.resources[type][sourceId] = {...entry, updatedAt: new Date().toISOString()};
  }

  entries(type) { return Object.entries(this.data.resources[type] || {}); }
  save() { writeJson(this.file, this.data); }
}
