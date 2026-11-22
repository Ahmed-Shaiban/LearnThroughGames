Game Learning - Hollow Knight mod
=================================

When the Knight dies, the Game Learning app shows a study question.
A right answer gives Geo in the game.

You need
--------
1. Hollow Knight (Steam, version 1.5).
2. The Game Learning app (GameLearning-Setup-<version>.exe from the same release).
3. Lumafly, the Hollow Knight mod manager: https://themulhima.github.io/Lumafly/

Install
-------
1. Open Lumafly. It finds the game by itself (or point it to the game folder).
2. Click "Manually Install" and choose this zip file.
   Lumafly also installs the Modding API if it is missing.
3. Start the Game Learning app first (a star icon appears near the clock).
4. Start Hollow Knight. Set Options > Video > Full Screen to OFF or BORDERLESS.
   The questions cannot appear over exclusive full screen.
5. Die. A question appears. Answer with keys 1-4 or the mouse.

Without Lumafly
---------------
Copy GameLearning.dll to:
  ...\Hollow Knight\hollow_knight_Data\Managed\Mods\GameLearning\
The Hollow Knight Modding API must already be installed.

Problems
--------
- No question appears: is the app running? Right-click the star icon > Open log.
- The question is behind the game: use borderless or windowed mode.
- In the game's main menu, "Mods" should list GameLearning.

More: https://github.com/Mohammed-Hashim18/game-learning
