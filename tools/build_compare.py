from pathlib import Path
import sys

p=Path('godan-w2in/content')
s=(p/'index.html').read_text(encoding='utf8')
s='\n'.join(line for line in s.splitlines() if '/__w2in/' not in line)
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+(p/'style.css').read_text(encoding='utf8')+'</style>')
for n in ['display','input','app']:
 s=s.replace(f'<script src="{n}.js" defer></script>','').replace('</body>','<script>\n'+(p/(n+'.js')).read_text(encoding='utf8')+'\n</script></body>')
s=s.replace('</style>',Path('tools/landscape-compare.css').read_text(encoding='utf8')+'</style>').replace('</body>','<script>\n'+Path('tools/landscape-compare.js').read_text(encoding='utf8')+'</script></body>')
Path(sys.argv[1]).write_text(s,encoding='utf8')