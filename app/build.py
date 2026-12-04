#!/usr/bin/env python3
"""Gera dist/index.html (arquivo único) + assets. Uso: python3 build.py"""
import base64, os, shutil, re
R = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(R, 'src'); D = os.path.join(R, 'dist')
order = ['core.js', 'app.js', 'public.js', 'dashboard.js', 'agenda.js', 'clients.js', 'sales.js', 'marketing.js', 'profile.js', 'team.js', 'reports.js']
js = '\n'.join(open(os.path.join(S, f), encoding='utf-8').read() for f in order) + '\nboot();\n'
css = open(os.path.join(S, 'styles.css'), encoding='utf-8').read()
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S); css = re.sub(r'\s*\n\s*', '', css); css = re.sub(r'\s*([{};,>])\s*', r'\1', css)
html = open(os.path.join(S, 'index.template.html'), encoding='utf-8').read()
html = html.replace('/*CSS*/', css).replace('/*CONFIG*/', open(os.path.join(S, 'config.js'), encoding='utf-8').read())
html = html.replace('<script>/*LOGO*/</script>\n', '').replace('/*JS*/', js.replace('</script>', '<\\/script>'))
os.makedirs(os.path.join(D, 'assets'), exist_ok=True)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
for f in ['manifest.webmanifest', 'sw.js']: shutil.copy(os.path.join(S, f), D)
for f in ['icon-64.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'logo-original.png', 'logo-t-640.webp', 'logo-light-640.webp', 'logo-t-1600.png', 'logo-light-1600.png', 'anderson-949.webp', 'anderson-640.webp', 'anderson-avatar.webp', 'og-image.jpg']: shutil.copy(os.path.join(R, 'assets', f), os.path.join(D, 'assets'))
print('dist/index.html', round(len(html) / 1024), 'KB')

# Versão de demonstração (backend simulado em memória) para apresentação
DD = os.path.join(R, 'dist-demo'); os.makedirs(os.path.join(DD, 'assets'), exist_ok=True)
demo = html.replace(open(os.path.join(S, 'config.js'), encoding='utf-8').read(), open(os.path.join(S, 'demo.js'), encoding='utf-8').read().replace('</script>', '<\\/script>'))
demo = demo.replace('<title>Anderson Clarkson Concept</title>', '<title>Anderson Clarkson Concept · Demonstração</title>').replace('<link rel="manifest" href="manifest.webmanifest">\n', '')
open(os.path.join(DD, 'index.html'), 'w', encoding='utf-8').write(demo)
for f in ['icon-64.png', 'icon-180.png', 'logo-t-640.webp', 'logo-light-640.webp', 'anderson-949.webp', 'anderson-640.webp', 'anderson-avatar.webp']: shutil.copy(os.path.join(R, 'assets', f), os.path.join(DD, 'assets'))
print('dist-demo/index.html ok')
