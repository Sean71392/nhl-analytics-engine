"""Build the site research assets from the existing published snapshot."""
from pathlib import Path
import json
import zipfile
import numpy as np
from analytics import load_skaters, recent_form, xg_diagnostics, simulate_game, scoring_probabilities

ROOT = Path(__file__).resolve().parent.parent
LAB = ROOT/'python_lab'
DIST = ROOT/'web'
rows = load_skaters(DIST/'data.js')
output = dict(numpy_version=np.__version__, form=recent_form(rows), diagnostics=xg_diagnostics(rows),
              simulation=simulate_game(3.2,2.8,20000,42), scoring=scoring_probabilities(.45))
(DIST/'research.js').write_text('window.ICE_RESEARCH='+json.dumps(output,separators=(',',':'),allow_nan=False)+';\n',encoding='utf-8')
project = DIST/'projects'
project.mkdir(exist_ok=True)
files = ['README.md','requirements.txt','analytics.py','run.py','.gitignore','.github/workflows/tests.yml',
         'tests/test_analytics.py','notebooks/iceedge_lab.ipynb','sample_data/synthetic_skaters.csv']
with zipfile.ZipFile(project/'iceedge-python-lab.zip','w',zipfile.ZIP_DEFLATED) as z:
    for name in files:
        z.write(LAB/name, name)
for name in ('analytics.py','README.md','notebooks/iceedge_lab.ipynb'):
    (project/Path(name).name).write_bytes((LAB/name).read_bytes())
print('Research assets generated with NumPy', np.__version__)
