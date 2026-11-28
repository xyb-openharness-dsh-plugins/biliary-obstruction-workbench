/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（黄疸/胆道梗阻 · 小清胆宝 BiliObsPal · CX-013）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（biliary-obstruction-main）。
 * `API_PREFIX` 必须为包名 slug（biliary-obstruction-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'biliary-obstruction-main'
export const PACKAGE_NAME = '@xyb-community/biliary-obstruction-workbench'
export const API_PREFIX = 'biliary-obstruction'
export const HOME_DIR = 'biliary-obstruction'
export const DB_FILE = 'biliary_obstruction_workbench.sqlite'
export const UI_ENTRY = 'index.html'
export const DEV_PORT = 7866
