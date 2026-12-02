import { afterAll, beforeEach, expect, jest } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';

let settingValue: string | undefined;
jest.mock('vscode', () => ({
    workspace: {
        getConfiguration: () => ({ get: () => settingValue }),
    },
}), { virtual: true });

import { getApiKey, getApiKeyWithSource } from '../../api/environment';
import { describeDownloadError, ExportCodeError } from '../../api/downloadErrors';
import { USER_AGENT } from '../../api/userAgent';

describe('getApiKeyWithSource', () => {
    const saved = process.env.FLUTTERFLOW_API_TOKEN;
    beforeEach(() => {
        settingValue = undefined;
        delete process.env.FLUTTERFLOW_API_TOKEN;
    });
    afterAll(() => {
        if (saved === undefined) { delete process.env.FLUTTERFLOW_API_TOKEN; } else { process.env.FLUTTERFLOW_API_TOKEN = saved; }
    });

    it('prefers the setting over the environment variable', () => {
        settingValue = 'setting-key';
        process.env.FLUTTERFLOW_API_TOKEN = 'env-key';
        expect(getApiKeyWithSource()).toEqual({ key: 'setting-key', source: 'setting' });
    });

    it('falls back to the env var when the setting is empty or blank', () => {
        process.env.FLUTTERFLOW_API_TOKEN = 'env-key';
        settingValue = '';
        expect(getApiKeyWithSource()).toEqual({ key: 'env-key', source: 'env' });
        settingValue = '   ';
        expect(getApiKeyWithSource()).toEqual({ key: 'env-key', source: 'env' });
    });

    it('trims whitespace and strips one pair of surrounding quotes', () => {
        settingValue = '  "quoted-key"  ';
        expect(getApiKey()).toBe('quoted-key');
        settingValue = "'single'";
        expect(getApiKey()).toBe('single');
        settingValue = undefined;
        process.env.FLUTTERFLOW_API_TOKEN = ' "env-key"\n';
        expect(getApiKeyWithSource()).toEqual({ key: 'env-key', source: 'env' });
    });

    it('does not strip mismatched quotes', () => {
        settingValue = `"abc'`;
        expect(getApiKey()).toBe(`"abc'`);
    });

    it('reports none when nothing is set', () => {
        expect(getApiKeyWithSource()).toEqual({ key: '', source: 'none' });
        expect(getApiKey()).toBe('');
    });
});

describe('describeDownloadError', () => {
    it('names the env var on 403', () => {
        const msg = describeDownloadError(new ExportCodeError(403, 'Unauthorized'), 'env');
        expect(msg).toContain('FLUTTERFLOW_API_TOKEN environment variable');
        expect(msg).toContain('(403)');
        expect(msg).toContain('Update or remove that variable');
    });
    it('names the setting on 401', () => {
        const msg = describeDownloadError(new ExportCodeError(401, 'x'), 'setting');
        expect(msg).toContain('flutterflow.userApiToken setting');
        expect(msg).toContain('(401)');
    });
    it('leaves other errors unchanged', () => {
        expect(describeDownloadError(new ExportCodeError(500, 'boom'), 'env')).toBe('status: 500 Message: boom');
        expect(describeDownloadError(new Error('nope'), 'env')).toBe('nope');
    });
});

describe('download path wiring', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../actions/downloadCode.ts'), 'utf8');
    it('uses the shared key helper, not the env var directly', () => {
        expect(src).toContain('getApiKeyWithSource()');
        expect(src).not.toContain('process.env.FLUTTERFLOW_API_TOKEN');
    });
});

describe('USER_AGENT', () => {
    it('carries the extension version from package.json', () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const version = require('../../../package.json').version;
        expect(USER_AGENT).toBe(`flutterflow-vscode/${version}`);
    });
});
