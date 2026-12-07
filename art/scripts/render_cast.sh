#!/bin/bash
# Aren first
RA() { /Applications/Blender.app/Contents/MacOS/Blender -b --python art/scripts/render_aren.py -- sheet "art/mixamo/Sword And Shield $1.fbx" public/sprites/aren/$2.png $3 $4 $5 2>&1 | grep -E "SHEET|Error|Traceback"; }
RA Idle idle 1 77 3; RA Idle-2 flourish 1 261 6; RA Slash slash 6 36 2; RA Slash-2 slash2 14 44 2; RA Block block 1 21 2
RA Impact impact 1 30 2; RA Death death 1 118 3; RA Walk walk 1 34 2; RA Death kneel 56 64 2
# Renders every enemy and companion sheet. Run from the repo root.
B=/Applications/Blender.app/Contents/MacOS/Blender
M=art/mixamo
SS="$M/Sword And Shield"
R() { # model out anim first last step props
  mkdir -p "$(dirname "$2")"
  "$B" -b --python art/scripts/render_figure.py -- "$M/$1.fbx" "$3" "$2" "$4" "$5" "$6" "${7:-none}" 2>&1 | grep -E "SHEET|Error|Traceback"
}
melee() { # model dir props
  R "$1" "$2/idle.png" "$SS Idle.fbx" 1 77 3 "$3"
  R "$1" "$2/attack.png" "$SS Slash-2.fbx" 14 44 2 "$3"
  R "$1" "$2/hit.png" "$SS Impact.fbx" 1 30 2 "$3"
  R "$1" "$2/death.png" "$SS Death.fbx" 1 118 3 "$3"
}
caster() { # model dir props
  R "$1" "$2/idle.png" "$SS Idle.fbx" 1 77 3 "$3"
  R "$1" "$2/attack.png" "$M/Spell Cast.fbx" 1 35 2 "$3"
  R "$1" "$2/hit.png" "$SS Impact.fbx" 1 30 2 "$3"
  R "$1" "$2/death.png" "$SS Death.fbx" 1 118 3 "$3"
}
E=public/sprites/enemies
melee "Zombiegirl W Kurniawan" $E/pilgrim none
melee "Skeletonzombie T Avelange" $E/husk none
melee "Demon T Wiezzorek" $E/brute none
caster "Vampire A Lusth" $E/cult none
caster "Heraklios By A. Dizon" $E/judge staff
R "Parasite L Starkie" $E/hound/idle.png "$M/Running Crawl.fbx" 1 21 1 none,noturn
R "Parasite L Starkie" $E/hound/death.png "$SS Death.fbx" 1 118 3 none
C=public/sprites/companions
companion() { # model dir attackAnim first last props
  R "$1" "$2/idle.png" "$SS Idle.fbx" 1 77 3 "$6"
  R "$1" "$2/attack.png" "$3" "$4" "$5" 2 "$6"
  R "$1" "$2/walk.png" "$SS Walk.fbx" 1 34 2 "$6"
}
companion "Erika Archer" $C/archer "$M/Spell Cast.fbx" 1 35 none
companion "Nightshade J Friedrich" $C/whisperer "$M/Spell Cast.fbx" 1 35 none
# Medea's download came in broken (a hundredth of its size), so Auria uses the Vampire model
companion "Vampire A Lusth" $C/sister "$M/Spell Cast.fbx" 1 35 staff
companion "Warzombie F Pedroso" $C/spear "$SS Slash-2.fbx" 14 44 staff
companion "Knight D Pelegrini" $C/apprentice "$SS Slash-2.fbx" 14 44 sword_shield
P=public/sprites/people
# townsfolk use the calm idles that came with their downloads
R "new-Idle-2" $P/nan/idle.png "$M/new-Idle-2.fbx" 1 60 3 none
R "new-Idle-3" $P/ilias/idle.png "$M/new-Idle-3.fbx" 1 60 3 none
R "new-Idle" $P/theia/idle.png "$M/new-Idle.fbx" 1 60 3 none
R "Peasant Man" $P/brennos/idle.png "$M/new-Idle-4.fbx" 1 60 3 none
R "Peasant Man" $P/brennos/hammer.png "$SS Slash-2.fbx" 14 44 2 hammer
echo CAST DONE
