import { readFileSync } from 'fs';
import { writeFile, mkdir } from 'fs/promises';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = resolve(__dirname, '../templates');

export default class ServiceGenerator {
  constructor(config, root) {
    this.config = config;
    this.root = root;
  }

  compile(templatePath, data) {
    const src = readFileSync(templatePath, 'utf8');
    return Handlebars.compile(src)(data);
  }

  async write(filePath, content) {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, content, 'utf8');
  }

  async generate() {
    for (const service of this.config.services) {
      const ctx = { ...service, nodeVersion: this.config.nodeVersion };
      const dir = resolve(this.root, 'services', service.name);

      await this.write(
        resolve(dir, 'Dockerfile'),
        this.compile(resolve(TEMPLATES, 'docker/Dockerfile.hbs'), ctx)
      );

      await this.write(
        resolve(dir, 'package.json'),
        this.compile(resolve(TEMPLATES, 'service/package.json.hbs'), ctx)
      );

      await this.write(
        resolve(dir, 'index.js'),
        this.compile(resolve(TEMPLATES, 'service/index.js.hbs'), ctx)
      );

      await this.write(
        resolve(dir, 'db.js'),
        this.compile(resolve(TEMPLATES, 'service/db.js.hbs'), ctx)
      );
    }
  }
}
