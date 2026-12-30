"""Recopie la fabrique d'Excel de l'appli (js/excel.js) dans la fonction Supabase, pour n'avoir qu'une seule
présentation. À relancer après chaque changement de js/excel.js, puis redéployer la fonction « excel »."""
import re, pathlib
ici = pathlib.Path(__file__).parent
s = (ici / '../../../js/excel.js').read_text()
def bloc(debut):
    i = s.index(debut)
    return s[i:re.compile(r'^\}\n|^\];\n', re.M).search(s, i).end()]
noms = ['const MOIS_EXCEL', 'function feuilleExcel(', 'function soldeDebut(', 'function feuilleDeposante(',
        'function nomOnglet(', 'async function classeurToutesClientes(', 'function calculerFormules(']
(ici / 'fabrique.js').write_text(
    "/* Fichier fabriqué par preparer.py à partir de js/excel.js : ne pas modifier ici. */\nimport ExcelJS from './classeur.js';\n"
    + '\n'.join(bloc(n) for n in noms) + '\nexport { classeurToutesClientes };\n')
