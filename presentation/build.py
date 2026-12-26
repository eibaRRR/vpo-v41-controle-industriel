"""Génération locale du support PDF, depuis la racine du projet."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
import csv
for f,s in [('A','arial'),('B','arialbd')]:
    fm.registerFont(TTFont(f,'C:/Windows/Fonts/'+s+'.ttf'))
c=Canvas('presentation/slides.pdf',pagesize=(960,540))
c.setTitle('V41 • Contrôle industriel des bougies')
c.setAuthor('Maaroufi Rabie')
ink='#122D44'
teal='#00736C'
gray='#456071'
def txt(x,y,t,z=21,b=False,color=ink,right=False):
    f='B' if b else 'A'
    w=fm.stringWidth(t,f,z)
    assert (x>=w if right else x+w<960),(t,w)
    c.setFillColor(HexColor(color))
    c.setFont(f,z)
    (c.drawRightString if right else c.drawString)(x,540-y,t)
def photo(file,x,y,w,h):
    a=ImageReader(file)
    c.drawImage(a,x,540-y-h,w,h,preserveAspectRatio=True,anchor='c')
def slide(title,sub):
    c.showPage()
    txt(48,65,title,32,True)
    txt(48,105,sub,18,False,gray)
    txt(48,517,'EMSI Tanger     /     V41     /     Maaroufi Rabie',11,False,gray)
    txt(912,517,str(c.getPageNumber()),12,True,teal,True)
def table(headers,rows,xs,top=179,gap=55):
    for i,row in enumerate([headers]+rows):
        for j,(x,v) in enumerate(zip(xs,row)):
            txt(x,top+i*gap,v,17 if i==0 else 22,i==0 or j==0,teal if not i else ink,j>0)
def line(y,t):txt(48,y,t,20,False,gray)
def cap(t):txt(48,461,t,20,True,teal)
first=next(r for r in csv.DictReader(open('splits_manifest.csv')) if r['assigned_split']=='learning')
photo('data/'+first['relative_path'],448,0,512,540)
txt(43,104,'VISION PAR ORDINATEUR     /     V41',15,True,teal)
txt(43,207,'Le coût des erreurs',39,True)
txt(43,257,'de contrôle',39,True)
txt(43,323,'Inspection de bougies sur VisA',21,False,gray)
txt(43,427,'Maaroufi Rabie',22,True)
txt(43,461,'EMSI Tanger, 5e année IIR, groupe 2',16,False,gray)
slide('Combien coûte un défaut manqué ?','Une fausse alerte coûte une unité. Un défaut manqué en coûte 1, 5 ou 20.')
txt(48,205,'Coût par inspection',23,True,teal)
txt(48,267,'E = π × FNR × coût du défaut + (1 − π) × FPR',32,True)
line(330,'Le FNR mesure la part de défauts manqués parmi les images défectueuses.')
line(370,'Le FPR mesure la part de fausses alertes parmi les images conformes.')
cap('La fréquence π vaut 1 % sur la ligne stable et 10 % sur la ligne dégradée.')
slide('Seules les normales servent au réglage','VisA, catégorie candle. Le tirage de graine 42 réserve 20 % des normales au réglage.')
table(['Origine','Lot','Images','Usage'],[['900 normales','Apprentissage','720','Banques de référence'],['','Validation','180','Calcul des seuils'],['Test officiel','Normales','100','Fausses alertes'],['','Anomalies','100','Défauts manqués']],[48,474,610,905],169,49)
txt(48,415,'Banques de normales   →   Seuils de validation   →   Gel SHA-256   →   Test officiel',20,True)
cap('Deux paires très proches relient le test au développement. Le test reste entier.')
slide('Deux façons de mesurer un écart','Les deux scores utilisent les mêmes images RVB de 224 × 224 pixels.')
photo('figures/pilote.png',48,122,864,202)
line(360,'A compare les couleurs et les variations de gris aux 720 images normales.')
line(401,'B compare chaque région à 8 640 références extraites avec ResNet-18.')
cap('B retient les cinq plus grandes distances. Les taches du pilote sont simulées.')
slide('Les seuils changent les erreurs de contrôle','Chaque seuil vient des 180 normales de validation. P95 sert de référence.')
table(['Percentile','Seuil A','Seuil B','FP de B','FN de B'],[['P90','0,04274','0,45097','5','44'],['P95','0,04909','0,48030','2','56'],['P97,5','0,05549','0,49039','2','63'],['P99','0,07190','0,51975','1','75']],[48,340,536,718,897])
cap('À P95, A produit 7 fausses alertes et manque 60 défauts sur le même test.')
slide('Coût attendu pour 1 000 inspections','Chaque colonne associe une prévalence à un rapport de coûts. Le bleu foncé indique un coût élevé.')
photo('figures/couts.png',65,133,830,337)
txt(48,489,'Les montants sont exprimés en unités de fausse alerte. La couleur suit une échelle logarithmique.',14,False,gray)
slide('La fréquence change le classement','Minimum observé parmi les huit politiques principales, en unités pour 1 000 inspections')
table(['Coût du défaut','Avec 1 % de défauts','Avec 10 % de défauts'],[['× 1','B P99      17,4','B P95      74,0'],['× 5','B P99      47,4','B P90    265,0'],['× 20','B P95    131,8','B P90    925,0']],[48,520,890])
line(398,'À 1 % et au rapport 5, seuls 0,4 point séparent B P99 et B P95.')
cap('Ces classements décrivent le test. Les seuils restent ceux de la validation.')
slide('La moyenne détecte davantage de défauts','L’ablation conserve les mêmes distances et remplace les cinq extrêmes par les 784 sites.')
table(['Agrégation à P95','AUROC','AP','FP','FN'],[['Cinq extrêmes','0,849','0,859','2','56'],['Moyenne','0,931','0,925','8','23']],[48,457,618,755,885])
line(358,'À 10 % et au rapport 20, la moyenne réduit le coût de 1 138 à 532 pour 1 000.')
line(400,'À 1 % et à coûts égaux, elle le fait passer de 25,4 à 81,5.')
cap('Le gain de rappel s’accompagne de six fausses alertes supplémentaires.')
slide('La vérification humaine a un coût','B entre P90 et P99, scores élevés en priorité. Le plafond est de 15 % et le tarif de 0,2 unité.')
table(['Fréquence','Part revue','Sans revue','Avec revue'],[['1 %','4,27 %','131,80','106,44'],['10 %','6,70 %','1 138,00','902,40']],[48,435,655,890])
line(347,'Coûts pour 1 000 inspections au rapport 20, avec B P95 comme référence.')
line(393,'Sur le test équilibré, 30 contrôles laissent 1 fausse alerte et 47 défauts manqués.')
cap('La simulation suppose que la personne qui contrôle ne se trompe jamais.')
slide('Les défauts discrets échappent au contrôle','Les dix premières erreurs de B à P95. Les cadres rouges entourent les zones annotées.')
photo('figures/cas.png',48,130,864,292)
cap('La trace de l’image 000 occupe moins de 0,1 % de la surface.')
slide('Quel coût annoncer en usine ?','À P95, B manque 56 % des défauts et rejette 2 % des images conformes.')
txt(48,192,'131,8 à 1 % de défauts',32,True,teal)
txt(48,247,'1 138 à 10 % de défauts',32,True,teal)
line(299,'Ces deux coûts portent sur 1 000 inspections, avec un défaut facturé 20 unités.')
line(354,'Le réseau préentraîné sur ImageNet peut avoir déjà vu des objets similaires.')
line(395,'Le test ne contient que 100 exemples par classe et une seule catégorie.')
cap('Avant déploiement, il faut mesurer la fréquence et les coûts sur la ligne réelle.')
c.save()

