/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const postcss = require('postcss');
const createPlugin = require('../src/plugin');

describe('postcss-react-strict-dom', () => {
  const fixturesDir = path.resolve(__dirname, '__fixtures__');

  async function runPlugin(options = {}, inputCSS = '@react-strict-dom;') {
    // Create a new instance for each test as the plugin is stateful
    const postcssPlugin = createPlugin();

    const plugin = postcssPlugin({
      cwd: fixturesDir,
      include: ['**/*.js'],
      babelConfig: {
        configFile: path.join(fixturesDir, '.babelrc.js')
      },
      ...options
    });

    const processor = postcss([plugin]);
    const result = await processor.process(inputCSS, {
      from: path.join(fixturesDir, 'input.css')
    });

    return result;
  }

  test('extracts CSS from files', async () => {
    const result = await runPlugin();

    expect(result.css).toMatchInlineSnapshot(`
"
@layer priority1, priority2, priority3, priority4;
@layer priority1{
.x1ghz6dp{margin:0}
.x1717udv{padding:0}
}
@layer priority2{
.xng3xce{border-style:none}
.x1y0btm7{border-style:solid}
.xc342km{border-width:0}
.xmkeg23{border-width:1px}
.xe8uvvx{list-style:none}
.xysyzu8{overflow:auto}
.x1hl2dhg{text-decoration:none}
}
@layer priority3{
.xuw900x{aspect-ratio:attr(width)  / attr(height)}
.x42x0ya{background-color:black}
.x1u857p9{background-color:green}
.xrkmrrc{background-color:red}
.x9f619{box-sizing:border-box}
.x1lxnp44{font-family:monospace,"monospace"}
.xngnso2{font-size:1.5rem}
.xrv4cvt{font-size:1em}
.x117nqv4{font-weight:bold}
.x288g5{resize:vertical}
.x16tdsg8{text-align:inherit}
.x1vvkbs{word-wrap:break-word}
}
@layer priority4{
.xjm9jq1{height:1px}
.xt7dq6l{height:auto}
.x193iq5w{max-width:100%}
}"
`);

    // Check that messages contain dependency information
    expect(result.messages.length).toBeGreaterThan(0);
    expect(result.messages.some((m) => m.type === 'dir-dependency')).toBe(true);
  });

  test('handles empty CSS input without @-rule', async () => {
    const result = await runPlugin({}, '/* No @-rule here */');

    expect(result.css).toMatchInlineSnapshot('"/* No @-rule here */"');
    expect(result.messages.length).toBe(0);
  });

  test('handles exclude patterns', async () => {
    const result = await runPlugin({
      exclude: ['**/styles-second.js']
    });

    // Should not contain styles-second.js styles
    expect(result.css).not.toContain('green');

    expect(result.css).toMatchInlineSnapshot(`
"
@layer priority1, priority2, priority3, priority4;
@layer priority1{
.x1ghz6dp{margin:0}
.x1717udv{padding:0}
}
@layer priority2{
.xng3xce{border-style:none}
.x1y0btm7{border-style:solid}
.xc342km{border-width:0}
.xmkeg23{border-width:1px}
.xe8uvvx{list-style:none}
.xysyzu8{overflow:auto}
.x1hl2dhg{text-decoration:none}
}
@layer priority3{
.xuw900x{aspect-ratio:attr(width)  / attr(height)}
.x42x0ya{background-color:black}
.xrkmrrc{background-color:red}
.x9f619{box-sizing:border-box}
.x1lxnp44{font-family:monospace,"monospace"}
.xngnso2{font-size:1.5rem}
.xrv4cvt{font-size:1em}
.x117nqv4{font-weight:bold}
.x288g5{resize:vertical}
.x16tdsg8{text-align:inherit}
.x1vvkbs{word-wrap:break-word}
}
@layer priority4{
.xjm9jq1{height:1px}
.xt7dq6l{height:auto}
.x193iq5w{max-width:100%}
}"
`);
  });

  test('skips files that do not match include/exclude patterns', async () => {
    const result = await runPlugin({
      include: ['**/styles-second.js']
    });

    // Should contain styles-second.js styles but not styles.js
    expect(result.css).not.toContain('red');

    expect(result.css).toMatchInlineSnapshot(`
"
@layer priority1, priority2, priority3, priority4;
@layer priority1{
.x1ghz6dp{margin:0}
.x1717udv{padding:0}
}
@layer priority2{
.xng3xce{border-style:none}
.x1y0btm7{border-style:solid}
.xc342km{border-width:0}
.xmkeg23{border-width:1px}
.xe8uvvx{list-style:none}
.xysyzu8{overflow:auto}
.x1hl2dhg{text-decoration:none}
}
@layer priority3{
.xuw900x{aspect-ratio:attr(width)  / attr(height)}
.x42x0ya{background-color:black}
.x1u857p9{background-color:green}
.x9f619{box-sizing:border-box}
.x1lxnp44{font-family:monospace,"monospace"}
.xngnso2{font-size:1.5rem}
.xrv4cvt{font-size:1em}
.x117nqv4{font-weight:bold}
.x288g5{resize:vertical}
.x16tdsg8{text-align:inherit}
.x1vvkbs{word-wrap:break-word}
}
@layer priority4{
.xjm9jq1{height:1px}
.xt7dq6l{height:auto}
.x193iq5w{max-width:100%}
}"
`);
  });

  test('skips files that Babel ignores', async () => {
    const result = await runPlugin({
      babelConfig: {
        configFile: path.join(fixturesDir, '.babelrc.js'),
        ignore: [path.join(fixturesDir, 'styles-second.js')]
      }
    });

    expect(result.css).toContain('red');
    expect(result.css).not.toContain('green');
  });

  describe('repeated builds', () => {
    const source = (color) => `import { css } from 'react-strict-dom';
export const styles = css.create({ box: { color: '${color}' } });
`;

    let tempDir;
    let mtime;
    let transformed;
    let build;

    // Creates a build function with its own state, like a new worker process
    function createBuild(options) {
      const processor = postcss([
        createPlugin()({
          cwd: tempDir,
          include: ['*.js'],
          babelConfig: {
            configFile: path.join(fixturesDir, '.babelrc.js'),
            plugins: [
              () => ({
                pre: (file) =>
                  transformed.push(path.basename(file.opts.filename))
              })
            ]
          },
          ...options
        })
      ]);
      return async (name = 'input.css') => {
        const { css } = await processor.process('@react-strict-dom;', {
          from: path.join(tempDir, name)
        });
        return css;
      };
    }

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'postcss-rsd-'));
      mtime = Date.now() / 1000;
      transformed = [];
      build = createBuild();
    });

    afterEach(() => {
      jest.restoreAllMocks();
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    // The builder finds changed files by mtime, so give each write its own
    function writeFile(name, contents) {
      const file = path.join(tempDir, name);
      fs.writeFileSync(file, contents);
      mtime += 1;
      fs.utimesSync(file, mtime, mtime);
    }

    test('concurrent builds get the same styles', async () => {
      const countTransforms = () =>
        transformed.filter((name) => name === 'a.js').length;

      writeFile('a.js', source('red'));
      let [a, b] = await Promise.all([build('a.css'), build('b.css')]);
      expect(a).toContain('color:red');
      expect(b).toBe(a);
      expect(countTransforms()).toBe(1);

      writeFile('a.js', source('blue'));
      [a, b] = await Promise.all([build('a.css'), build('b.css')]);
      expect(a).toContain('color:blue');
      expect(a).not.toContain('color:red');
      expect(b).toBe(a);
      expect(countTransforms()).toBe(2);
    });

    test('removes the styles of deleted files', async () => {
      writeFile('a.js', source('red'));
      expect(await build()).toContain('color:red');

      fs.rmSync(path.join(tempDir, 'a.js'));
      expect(await build()).not.toContain('color:red');
    });

    test.each([
      ['has no styles', "import { css } from 'react-strict-dom';\n"],
      ['does not use react-strict-dom', 'export const styles = {};\n']
    ])('removes the styles of a file that now %s', async (_, contents) => {
      writeFile('a.js', source('red'));
      expect(await build()).toContain('color:red');

      writeFile('a.js', contents);
      expect(await build()).not.toContain('color:red');
    });

    test('keeps the styles of a file that fails to transform', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      writeFile('a.js', source('red'));
      expect(await build()).toContain('color:red');

      writeFile('a.js', `${source('blue')}export const broken = ;\n`);
      expect(await build()).toContain('color:red');
      expect(await build()).toContain('color:red');
      expect(warn).toHaveBeenCalledTimes(1);
    });

    test('repeats an error until the first build succeeds', async () => {
      writeFile('a.js', 'import "react-strict-dom"; export const broken = ;\n');
      await expect(build()).rejects.toThrow('Unexpected token');
      await expect(build()).rejects.toThrow('Unexpected token');

      writeFile('a.js', source('red'));
      expect(await build()).toContain('color:red');
    });

    describe('disk cache', () => {
      const { env, ppid } = process;
      const cacheDir = () => path.join(tempDir, 'node_modules/.cache');

      // The default options have a plugin function, which can't be cached
      const createWorker = (babelConfig) =>
        createBuild({
          babelConfig: {
            configFile: path.join(fixturesDir, '.babelrc.js'),
            ...babelConfig
          }
        });

      // Changes a file but not its mtime, so that only a build without a cache
      // finds the change
      function replaceFile(name, contents) {
        writeFile(name, contents);
        mtime -= 1;
        fs.utimesSync(path.join(tempDir, name), mtime, mtime);
      }

      beforeEach(() => {
        process.env = { ...env, NODE_ENV: 'development', TURBOPACK: '1' };
      });

      afterEach(() => {
        process.env = env;
        process.ppid = ppid;
      });

      test('keeps the styles of unchanged files for new workers', async () => {
        writeFile('a.js', source('red'));
        writeFile('b.js', source('green'));
        const css = await createWorker()();
        expect(css).toContain('color:red');

        replaceFile('b.js', source('blue'));
        expect(await createWorker()()).toBe(css);

        fs.rmSync(path.join(tempDir, 'b.js'));
        writeFile('a.js', source('orange'));
        const newCss = await createWorker()();
        expect(newCss).toContain('color:orange');
        expect(newCss).not.toMatch(/color:(red|green|blue)/);
        expect(fs.readdirSync(cacheDir())).toEqual([
          'postcss-react-strict-dom.json'
        ]);
      });

      test('starts empty when the dev server restarts', async () => {
        writeFile('a.js', source('red'));
        expect(await createWorker()()).toContain('color:red');

        replaceFile('a.js', source('blue'));
        process.ppid = ppid + 1;
        expect(await createWorker()()).toContain('color:blue');
      });

      test('starts empty when the Babel options change', async () => {
        writeFile('a.js', source('red'));
        expect(await createWorker({ ignore: [/ignored-a\.js/] })()).toContain(
          'color:red'
        );

        replaceFile('a.js', source('blue'));
        expect(await createWorker({ ignore: [/ignored-b\.js/] })()).toContain(
          'color:blue'
        );
      });

      test('starts empty when a Babel config file changes', async () => {
        const config = JSON.stringify({
          extends: path.join(fixturesDir, '.babelrc.js')
        });
        const options = { configFile: undefined, cwd: tempDir };
        writeFile('babel.config.json', config);
        writeFile('a.js', source('red'));
        expect(await createWorker(options)()).toContain('color:red');

        replaceFile('a.js', source('blue'));
        writeFile('babel.config.json', config);
        expect(await createWorker(options)()).toContain('color:blue');
      });

      test('repeats an error in a new worker', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        writeFile('a.js', source('red'));
        const worker = createWorker();
        await worker();

        writeFile('a.js', `${source('blue')}export const broken = ;\n`);
        expect(await worker()).toContain('color:red');
        await expect(createWorker()()).rejects.toThrow('Unexpected token');
      });

      test.each([
        ['without Turbopack', { TURBOPACK: undefined }],
        ['in production', { NODE_ENV: 'production' }]
      ])('is not used %s', async (_, values) => {
        for (const [name, value] of Object.entries(values)) {
          if (value == null) {
            delete process.env[name];
          } else {
            process.env[name] = value;
          }
        }
        writeFile('a.js', source('red'));
        await createWorker()();
        expect(fs.existsSync(cacheDir())).toBe(false);
      });

      test('is not used when the Babel options have a function', async () => {
        writeFile('a.js', source('red'));
        await createBuild()();
        expect(fs.existsSync(cacheDir())).toBe(false);
      });
    });
  });
});
