# Tester le tuteur de français dans le navigateur

Depuis la racine du projet, lancez `npm.cmd run dev` et ouvrez `http://localhost:3000` dans Chrome ou Edge. Utilisez l’adresse imprimée par Next.js si le port 3000 est déjà occupé. Gardez `OPENAI_API_KEY` dans `.env.local`. `OPENAI_MODEL` et `OPENAI_TRANSCRIPTION_MODEL` sont configurables et ont des valeurs par défaut. Redémarrez le serveur après toute modification de `.env.local`.

Les liens **Tableau** et **Tuteur** ouvrent les zones de l’atelier. La barre inférieure ouvre **Leçons** pour les leçons guidées, **Nouvel exercice** pour saisir une question ou joindre une image, et **Session** pour le bilan et la sauvegarde sur cet appareil. Fermez le panneau avec **Échap**, le bouton de fermeture ou un clic à l’extérieur. Un brouillon reste disponible quand vous changez de panneau.

## Leçon guidée

1. Ouvrez **Essayer une leçon**, puis cliquez sur **Écouter l’explication**. Vérifiez que la voix prononce correctement « Il pleuvait quand je suis parti » dans la leçon et que l’exemple est lisible sur le tableau.
2. Cliquez sur **Étape suivante** dans la carte du tuteur. La barre de progression doit avancer avec le nouvel exemple au début de sa narration. Cliquez sur **Pause**, **Reprendre**, puis **Interrompre**. L’explication en cours doit s’arrêter et le tableau doit conserver ce qui a déjà été dessiné.
3. Cliquez sur **Réécouter**. Dans les outils de développement, onglet **Réseau**, filtrez `voice-turn`. La relecture ne doit générer aucune requête vers cette route.
4. Une fois à la dernière étape, cliquez sur **Faire l’exercice**. Le focus doit arriver sur la première réponse. Vérifiez qu’une erreur affiche un indice et qu’une bonne réponse valide l’exercice.
5. Dessinez une forme, gommez-la, puis essayez **Annuler** et **Rétablir**. L’illustration du tuteur doit rester sur le tableau. Ajoutez une note avec l’icône de texte, exportez le tableau, puis enregistrez et restaurez la session après rechargement.

## Question avec le microphone

1. Sur la page d’accueil, choisissez **Poser une question**. Le tuteur est accessible directement.
2. Dans l’onglet **Voix**, cliquez sur **Parler**, autorisez le microphone, puis demandez « Peux-tu dessiner la différence entre l’imparfait et le passé composé avec deux exemples ? ». Cliquez sur **Envoyer ma question**. Le micro s’arrête automatiquement après 20 secondes et envoie le clip enregistré.
   L’orbe réagit au niveau du micro et le minuteur affiche la durée. **Annuler l’enregistrement** ou passer à **Texte** pendant la capture abandonne le clip. Pendant une explication, passer d’un onglet à l’autre conserve la lecture en cours.
3. Dépliez **Conversation** pour vérifier la transcription. Suivez l’objectif puis les illustrations animées. Essayez « Pourquoi utilise-t-on l’imparfait pour le décor ? » et vérifiez que la réponse reprend la situation en cours.
4. Écrivez ou dessinez quelque chose de votre côté, puis interrompez une réponse à plusieurs scènes avant la suivante. Vérifiez que la scène suivante ne s’affiche pas et que votre travail est conservé.
5. Ouvrez la réponse de `/api/voice-turn` dans **Réseau**. Un tour parlé doit créer une seule requête navigateur. `metrics.inputTokens`, `metrics.outputTokens`, `metrics.asrMs` et `metrics.totalMs` donnent le budget et le temps côté serveur. Une question écrite doit avoir `asrMs: 0`. Une pause ou une relecture doit produire zéro appel.
6. Dans **Texte**, saisissez un brouillon, passez à **Voix**, puis revenez à **Texte**. Le brouillon doit être toujours présent. Refusez ensuite le microphone dans les paramètres du site puis rechargez. Après un clic sur **Parler**, la carte doit ouvrir **Texte** et expliquer le refus en français. Testez la voix et la lisibilité sur l’ordinateur et le téléphone prévus pour la démo.
7. Cliquez sur **Proposer mon exemple** dans **À votre tour**. Inventez une scène et expliquez votre choix. Vérifiez que le tuteur évalue votre exemple en lien avec l’objectif, puis propose un ajustement précis si nécessaire.

Le bouton **Parler** utilise OpenAI pour transcrire un clip puis produire les scènes. Le navigateur assure la lecture, selon les voix françaises installées. Quand la lecture est indisponible, le tableau et le texte restent utilisables. Ouvrez les autorisations et la console réseau avant de partager un résultat, et ne partagez jamais de clé API.
