import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({server:{watch:{ignored:['**/tools/.cache/**']}},build:{rolldownOptions:{input:{game:fileURLToPath(new URL('./index.html',import.meta.url)),controle:fileURLToPath(new URL('./controle.html',import.meta.url))}}}});
