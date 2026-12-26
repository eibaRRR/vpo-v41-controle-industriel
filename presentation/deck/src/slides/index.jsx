import Slide01 from './Slide01.jsx';
import Slide02 from './Slide02.jsx';
import Slide03 from './Slide03.jsx';
import Slide04 from './Slide04.jsx';
import Slide05 from './Slide05.jsx';
import Slide06 from './Slide06.jsx';
import Slide07 from './Slide07.jsx';
import Slide08 from './Slide08.jsx';
import Slide09 from './Slide09.jsx';
import Slide10 from './Slide10.jsx';

export const SLIDES = [
  { id: 'ouverture', shortTitle: 'Le coût des erreurs de contrôle', title: 'Le coût des erreurs de contrôle', Component: Slide01 },
  { id: 'formule', shortTitle: 'Toutes les erreurs ne coûtent pas pareil', title: 'Toutes les erreurs ne coûtent pas pareil', Component: Slide02 },
  { id: 'donnees', shortTitle: '1 100 images, un protocole gelé', title: '1 100 images, un protocole gelé', Component: Slide03 },
  { id: 'architecture', shortTitle: 'Deux représentations, un même verdict', title: 'Deux représentations, un même verdict', Component: Slide04 },
  { id: 'pilote', shortTitle: 'Une tache de 16 pixels change tout', title: 'Une tache de 16 pixels change tout', Component: Slide05 },
  { id: 'metriques', shortTitle: 'B_mean classe mieux, B_local alerte moins', title: 'B_mean classe mieux, B_local alerte moins', Component: Slide06 },
  { id: 'couts', shortTitle: 'B_local ou B_mean : cela dépend du scénario', title: 'B_local ou B_mean : cela dépend du scénario', Component: Slide07 },
  { id: 'revue', shortTitle: '30 places de revue, 15\u00A0% du lot', title: '30 places de revue, 15\u00A0% du lot', Component: Slide08 },
  { id: 'erreurs', shortTitle: 'Ce que le score rate : dix erreurs relues', title: 'Ce que le score rate : dix erreurs relues', Component: Slide09 },
  { id: 'conclusion', shortTitle: '7,6× plus lent, un gain à confirmer', title: '7,6× plus lent, un gain à confirmer', Component: Slide10 },
];
