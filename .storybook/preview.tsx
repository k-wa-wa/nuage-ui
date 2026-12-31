import type { Preview } from '@storybook/react-vite'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans-jp/400.css'
import '@fontsource/ibm-plex-sans-jp/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '../src/styles/index.css'

const preview: Preview = {
	parameters: {
		layout: 'fullscreen',
		backgrounds: { disable: true }
	},
	globalTypes: {
		theme: {
			description: '配色',
			toolbar: { title: '配色', icon: 'paintbrush', items: ['dark', 'green'], dynamicTitle: true }
		}
	},
	initialGlobals: { theme: 'dark' },
	decorators: [
		(Story, { globals }) => {
			if (globals.theme === 'green') document.documentElement.dataset.nuageTheme = 'green'
			else delete document.documentElement.dataset.nuageTheme
			return (
			<div style={{ position: 'relative', minHeight: '100vh', padding: 16, background: 'var(--bg)', color: 'var(--fg)' }}>
				<Story />
			</div>
			)
		}
	]
}

export default preview
