#!/usr/bin/env python3
"""Write a small hand-art-directed SVG set beside the original asset pack.

Each illustration below is a separate composition; this script does not make
palette swaps or pose variants. Existing files are never replaced.
"""

import json
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1] / "Real_Assests"

ASSETS: list[tuple[str, str, str]] = [
    ("Illustrations/Editorial_Scenes/creative-director-desk.svg", "Creative director at work", r'''
<ellipse cx="320" cy="560" rx="244" ry="23" fill="#DDE5EF"/>
<path d="M78 473h484v29H78z" fill="#B16D4B"/><path d="M110 502v90m418-90v90" stroke="#39445A" stroke-width="18" stroke-linecap="round"/>
<rect x="364" y="182" width="175" height="228" rx="12" fill="#222B43"/><rect x="375" y="194" width="153" height="194" rx="5" fill="#9CD9DD"/>
<path d="M394 359q40-81 83-99l29 99Z" fill="#F4A261"/><circle cx="470" cy="238" r="20" fill="#FFD166"/>
<path d="M399 410 420 386h71l23 24v10H399z" fill="#39445A"/><path d="M441 420h30v19h-30z" fill="#56627A"/>
<path d="M170 464q4-93 59-126l63 7q51 36 55 119Z" fill="#328A9B" stroke="#26324A" stroke-width="7"/>
<path d="M214 338q-8-25-4-53l34-37 52 17 14 50-18 37Z" fill="#D69B78" stroke="#26324A" stroke-width="6"/>
<path d="M207 291q-14-68 42-86 57-16 74 42l-27-11-23-17q-21 26-61 30l9 42-16 11Z" fill="#20283A"/>
<path d="m273 351 25 18-14 30-24-23m-47 13-33 53m178-15 42 29" fill="none" stroke="#D69B78" stroke-width="15" stroke-linecap="round"/>
<path d="M257 388h137l26 79H235z" fill="#DDE8EF" stroke="#26324A" stroke-width="6"/><path d="m299 395 47 63m-42-63-47 63" stroke="#8DA5B5" stroke-width="3"/>
<path d="M94 274q0-19 19-19h55q19 0 19 19v124q0 18-19 18h-55q-19 0-19-18Z" fill="#E9F3F4" stroke="#39445A" stroke-width="7"/><path d="M106 289h69v84h-69z" fill="#F3C969"/><path d="M121 304h39m-39 18h28m-28 18h34" stroke="#FFF8E8" stroke-width="7" stroke-linecap="round"/>
<path d="M560 358q-26-8-36 17t8 54q28-16 28-71Zm-31 65q-25-16-42 0t-10 41q31 1 52-41Z" fill="#4F9B78"/>
'''),
    ("Illustrations/Editorial_Scenes/gamer-streamer.svg", "Streamer at a neon gaming setup", r'''
<path d="M60 80q0-25 25-25h470q25 0 25 25v425q0 25-25 25H85q-25 0-25-25Z" fill="#18233E"/>
<circle cx="489" cy="167" r="92" fill="#422E73"/><circle cx="489" cy="167" r="62" fill="#4BBFD0" opacity=".55"/>
<rect x="334" y="162" width="195" height="151" rx="12" fill="#111A2D" stroke="#60D5E4" stroke-width="7"/><rect x="348" y="176" width="166" height="118" fill="#243757"/>
<path d="M359 267q41-88 82-55t64-22v104H359Z" fill="#EC668B"/><path d="M345 321h173l24 20H321Z" fill="#677793"/><path d="M412 343v19m39-19v19" stroke="#8798B1" stroke-width="8"/>
<rect x="83" y="182" width="180" height="132" rx="11" fill="#10182A" stroke="#F09B55" stroke-width="7"/><rect x="96" y="194" width="154" height="104" fill="#3E315F"/><path d="M100 278q35-65 75-26t75-29v75H100Z" fill="#F0A252"/>
<path d="M65 350h480v21H65z" fill="#313E59"/><path d="M96 371v88m415-88v88" stroke="#303E59" stroke-width="16"/>
<path d="M198 347q6-97 70-116 63 18 71 116Z" fill="#D95E68" stroke="#101A31" stroke-width="7"/>
<path d="M232 259q-13-15-8-43 6-44 48-45 44 0 51 48l-22 51-53 5Z" fill="#D69C7A" stroke="#26324A" stroke-width="6"/>
<path d="M220 229q-19-76 44-91 64-8 72 65l-32-16-20-24q-19 32-59 37l8 34-14 14Z" fill="#20283A"/>
<path d="M217 211q-28-9-27 19 2 29 31 28m102-47q29-8 28 19-2 29-31 28" fill="none" stroke="#A3B8CA" stroke-width="7"/>
<path d="M194 237q-16-26-31-16l-14 27 19 14m184-25q14-27 30-16l14 27-20 14" fill="none" stroke="#D69C7A" stroke-width="9" stroke-linecap="round"/>
<path d="M231 354h130l30 27H206Z" fill="#C2CFDC" stroke="#101A31" stroke-width="6"/><path d="m247 362 24 14m8-14 24 14m8-14 24 14" stroke="#495976" stroke-width="4"/>
<path d="m100 123 8 18 18 8-18 7-8 19-7-19-19-7 19-8Zm470 92 6 14 14 6-14 6-6 14-6-14-14-6 14-6Z" fill="#70E4E6"/>
'''),
    ("Illustrations/Editorial_Scenes/presenter-with-dashboard.svg", "Presenter explaining a dashboard", r'''
<rect x="325" y="95" width="246" height="320" rx="15" fill="#F6F7F8" stroke="#26324A" stroke-width="7"/>
<path d="M352 128h192v30H352z" fill="#24324A"/><circle cx="369" cy="143" r="5" fill="#F4A261"/><circle cx="386" cy="143" r="5" fill="#EA6688"/><circle cx="403" cy="143" r="5" fill="#65B9AC"/>
<rect x="352" y="176" width="192" height="77" rx="8" fill="#E4F1F1"/><path d="M368 237v-26h22v26m10 0v-42h22v42m10 0v-59h22v59m10 0v-34h22v34" fill="#48A7B3"/>
<path d="M359 357q28-80 84-80t81 80Z" fill="#F1A85D"/><circle cx="447" cy="270" r="35" fill="#C98F70" stroke="#26324A" stroke-width="5"/>
<path d="M414 267q-7-58 40-62 39 7 37 47l-24-9-13-17q-13 21-43 25Z" fill="#302C39"/>
<path d="M415 356 394 399m101-42 24 47" stroke="#C98F70" stroke-width="13" stroke-linecap="round"/>
<path d="M112 397q14-108 92-123 74 8 93 123Z" fill="#37588C" stroke="#26324A" stroke-width="7"/><path d="M160 270q-8-23-4-48l34-38 48 17 12 47-19 39Z" fill="#B8795E" stroke="#26324A" stroke-width="6"/>
<path d="M153 225q-13-70 43-83 55-4 65 52l-24-9-21-18q-18 30-60 34l7 39-15 11Z" fill="#20283A"/>
<path d="m248 308 90-70" stroke="#B8795E" stroke-width="13" stroke-linecap="round"/><circle cx="337" cy="237" r="10" fill="#B8795E"/>
<path d="M116 399h216" stroke="#27354E" stroke-width="8" stroke-linecap="round"/><path d="M78 450h480" stroke="#DFE5E9" stroke-width="12" stroke-linecap="round"/>
<path d="M507 223h28m-28 16h19m-19 16h25" stroke="#A6B5C4" stroke-width="7" stroke-linecap="round"/>
'''),
    ("Illustrations/Editorial_Scenes/student-study-session.svg", "Student studying at a desk", r'''
<path d="M69 520q41-79 147-81 108 3 151 81" fill="#E5EFF2"/><path d="M101 470h447v25H101z" fill="#B87653"/><path d="M134 495v87m373-87v87" stroke="#4C5367" stroke-width="16"/>
<path d="M171 444q6-119 88-143 77 27 83 143Z" fill="#527C73" stroke="#29354B" stroke-width="7"/>
<path d="M220 322q-10-24-5-48l34-44 54 18 10 52-18 35Z" fill="#E4B18D" stroke="#29354B" stroke-width="6"/>
<path d="M214 273q-7-70 52-83 57-5 68 56l-23-10-22-19q-17 31-60 36l4 35-15 10Z" fill="#493C39"/>
<path d="M219 440 197 465m112-32 29 29" stroke="#E4B18D" stroke-width="13" stroke-linecap="round"/>
<path d="M206 465h170l18 13H191Z" fill="#F7F1E7" stroke="#29354B" stroke-width="5"/>
<path d="M241 456v-97h115v97Z" fill="#E8F0F3" stroke="#29354B" stroke-width="6"/><path d="M251 370h93v68h-93Z" fill="#F2C96B"/><path d="M264 385h62m-62 16h47m-47 16h56" stroke="#FFF8E8" stroke-width="6" stroke-linecap="round"/>
<path d="M419 457q-7-36 12-57t39 4l19 53Z" fill="#67A987"/><path d="M446 401q-13-18-3-38l24 4 7 35" fill="#4F946F"/>
<path d="M80 205h110v89H80z" fill="#F6F0E4" stroke="#515B6E" stroke-width="5"/><path d="m96 272 32-38 19 20 24-31" fill="none" stroke="#DB7D67" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="160" cy="222" r="8" fill="#E5B854"/>
'''),
    ("Illustrations/Editorial_Scenes/sprinter-in-motion.svg", "Runner sprinting", r'''
<path d="M126 496q54-27 125-20t160 19 117-12" fill="none" stroke="#DDE4EB" stroke-width="19" stroke-linecap="round"/>
<path d="m87 431 84-21m-61 55 88-18m-70 51 77-12" stroke="#6BB7C6" stroke-width="10" stroke-linecap="round"/>
<path d="M304 290q56-22 94 24l45 57-43 31-47-51-61 44-77-17 10-52Z" fill="#E85D62" stroke="#29334A" stroke-width="7" stroke-linejoin="round"/>
<path d="m372 362 63 71 76 14q15 3 12 15-3 12-18 10l-95-9-69-58m-91-14-78 47-59 13q-13 3-10 15 3 11 17 8l76-13 95-40" fill="#B87D61" stroke="#29334A" stroke-width="7" stroke-linejoin="round"/>
<path d="m268 316-30-75-63-39q-14-9-6-20 7-11 22-3l79 43 45 73" fill="#B87D61" stroke="#29334A" stroke-width="7" stroke-linejoin="round"/>
<path d="m342 310 59-44 42-61q8-12 19-6 13 7 5 21l-42 75-58 61" fill="#B87D61" stroke="#29334A" stroke-width="7" stroke-linejoin="round"/>
<path d="M272 286q-8-26 10-48l40-24 35 16 11 36-30 31Z" fill="#D9A07E" stroke="#29334A" stroke-width="6"/><path d="M276 244q-8-59 42-65 47 3 48 55l-24-10-21-18-34 31Z" fill="#292B37"/>
<path d="m379 402 42 50-19 14-52-49m-158 16-43 51-20-10 44-67" fill="#F5F6F4" stroke="#29334A" stroke-width="6"/><path d="m389 428 24 22-19 14-24-23m-186 28-19 25-20-10 18-27" fill="#F2B846"/>
<path d="M219 285 179 270m237 7 40-20M207 327l-50 3" stroke="#F2B846" stroke-width="8" stroke-linecap="round"/>
'''),
    ("Illustrations/Editorial_Scenes/photographer-on-location.svg", "Photographer on location", r'''
<circle cx="458" cy="150" r="61" fill="#F4C96A"/><path d="M0 442 148 276l92 103 121-174 199 237Z" fill="#93BFC2"/><path d="M0 468 162 347l84 76 115-117 199 150v144H0Z" fill="#5E8792"/><path d="m118 309 30-33 27 30-17-2-10 14-10-15Z" fill="#F3F4ED"/>
<path d="M135 483q17-108 80-130 62 18 82 130Z" fill="#DA745A" stroke="#29344B" stroke-width="7"/><path d="M173 362q-13-25-6-52l34-37 54 19 12 49-20 31Z" fill="#C78B6D" stroke="#29344B" stroke-width="6"/>
<path d="M166 319q-12-69 48-82 55 0 67 57l-27-11-22-20q-17 31-60 37l6 32-15 11Z" fill="#302D37"/>
<path d="m188 463 34-55m46 12 48 39" stroke="#C78B6D" stroke-width="14" stroke-linecap="round"/>
<rect x="292" y="350" width="143" height="108" rx="17" fill="#F3F1E8" stroke="#29344B" stroke-width="7" transform="rotate(-8 292 350)"/><rect x="307" y="364" width="111" height="75" rx="8" fill="#32445C" transform="rotate(-8 307 364)"/>
<circle cx="360" cy="401" r="26" fill="#79C5CD" stroke="#F4F1E8" stroke-width="8"/><circle cx="360" cy="401" r="11" fill="#243149"/><path d="m315 350 11-18 36-5 16 15" fill="#F3F1E8" stroke="#29344B" stroke-width="6" stroke-linejoin="round"/>
<path d="M70 491h500" stroke="#DDE9E3" stroke-width="10" stroke-linecap="round"/><path d="M500 426q-9-40 11-55 20 7 29 55m-19 1q-27-24-39-8-7 14 4 27" fill="#567E64"/>
'''),
    ("Illustrations/Editorial_Scenes/team-review-session.svg", "Team reviewing a project", r'''
<rect x="153" y="96" width="334" height="207" rx="14" fill="#25324A"/><rect x="169" y="112" width="302" height="174" rx="7" fill="#F1F6F5"/><path d="M191 259q55-106 112-68t98-51v123H191Z" fill="#97C8C4"/><circle cx="405" cy="163" r="25" fill="#F1BE61"/><path d="M275 303v25m94-25v25m-127 0h159" stroke="#59667A" stroke-width="10" stroke-linecap="round"/>
<path d="M32 499q8-93 70-107 64 14 73 107Z" fill="#6777A5" stroke="#29354B" stroke-width="6"/><circle cx="103" cy="355" r="37" fill="#9B654D" stroke="#29354B" stroke-width="5"/><path d="M65 354q-3-59 43-60 48 8 42 62l-19-15-15-19q-16 25-50 28Z" fill="#342B35"/><path d="m145 413 54-45" stroke="#9B654D" stroke-width="12" stroke-linecap="round"/>
<path d="M212 507q13-94 74-106 66 11 78 106Z" fill="#D27D5B" stroke="#29354B" stroke-width="6"/><circle cx="285" cy="359" r="36" fill="#E2B28E" stroke="#29354B" stroke-width="5"/><path d="M248 356q-2-57 39-64 47 6 45 63l-22-13-19-17q-15 23-43 31Z" fill="#725144"/><path d="m329 424 45-56" stroke="#E2B28E" stroke-width="12" stroke-linecap="round"/>
<path d="M398 500q10-88 66-102 59 14 71 102Z" fill="#4E9A8D" stroke="#29354B" stroke-width="6"/><circle cx="461" cy="359" r="36" fill="#C78664" stroke="#29354B" stroke-width="5"/><path d="M425 355q-1-56 39-63 44 5 44 62l-20-11-17-19q-17 24-45 31Z" fill="#1F2A38"/>
<path d="M175 372q31-18 57 0m144 0q24-22 49-2" fill="none" stroke="#D6A77D" stroke-width="10" stroke-linecap="round"/>
<path d="M87 167h42m-42 18h68m-68 18h49" stroke="#EDE9DC" stroke-width="7" stroke-linecap="round"/>
'''),
    ("Illustrations/Editorial_Scenes/artist-painting-mural.svg", "Artist painting a mural", r'''
<path d="M63 70q0-18 18-18h469q18 0 18 18v385q0 18-18 18H81q-18 0-18-18Z" fill="#F0E8D8"/><path d="M95 414q85-188 171-96t175-108q42 48 91 90v132H95Z" fill="#6B9DA0"/><path d="M98 433q73-69 128-23t124-25 182 29v26H98Z" fill="#E5A55C"/><circle cx="453" cy="155" r="36" fill="#E86F5B"/>
<path d="M190 508q8-106 77-128 71 17 84 128Z" fill="#394F78" stroke="#29354B" stroke-width="7"/><path d="M223 376q-12-24-6-54l35-43 55 22 12 49-21 38Z" fill="#C98C69" stroke="#29354B" stroke-width="6"/><path d="M219 332q-7-67 51-80 54 0 61 58l-22-11-23-19q-18 29-58 35l4 32-15 12Z" fill="#202B3A"/>
<path d="m229 497-43-85m148 19 53-47" stroke="#C98C69" stroke-width="15" stroke-linecap="round"/><path d="m366 385 66-41" stroke="#F3BF5E" stroke-width="8" stroke-linecap="round"/><path d="m415 353 39-28" stroke="#29354B" stroke-width="6" stroke-linecap="round"/>
<path d="M91 536h459" stroke="#C7B7A1" stroke-width="10" stroke-linecap="round"/><path d="M118 521v-74m403 74v-74" stroke="#98795B" stroke-width="12"/>
<path d="M103 134q29-24 49 0m-30-41q24-18 42 5m329 289q26-15 44 7" fill="none" stroke="#F7F1E5" stroke-width="7" stroke-linecap="round"/>
'''),
    ("Illustrations/Editorial_Scenes/remote-worker-window.svg", "Remote worker at a sunny window", r'''
<path d="M83 83h473v372H83z" fill="#E8F1EE"/><path d="M318 83h12v372h-12zM83 265h473v12H83z" fill="#F9FBF7"/><circle cx="449" cy="177" r="61" fill="#F4C765"/><path d="M330 249q37-86 88-30t114-16v52H330Z" fill="#8FC7C0"/>
<path d="M104 433h435v25H104z" fill="#A56D4B"/><path d="M143 458v96m356-96v96" stroke="#48546B" stroke-width="15"/>
<path d="M177 431q5-89 61-116l62 14q45 31 48 102Z" fill="#C95F66" stroke="#29354B" stroke-width="6"/><path d="M207 333q-8-23-3-49l31-35 50 16 12 44-19 35Z" fill="#D4A17E" stroke="#29354B" stroke-width="5"/><path d="M203 292q-8-61 45-75 52-2 61 51l-23-10-20-17q-17 26-54 31l4 31-13 10Z" fill="#352E35"/>
<path d="m222 421-24 25m108-35 38 28" stroke="#D4A17E" stroke-width="12" stroke-linecap="round"/><path d="M241 440h169l19 13H225Z" fill="#F7F1E4" stroke="#29354B" stroke-width="5"/><path d="M279 431v-94h112v94Z" fill="#364961"/><path d="M289 343h92v76h-92Z" fill="#9FD1D0"/><path d="m294 402 27-35 20 20 19-29 21 44Z" fill="#F2AC5D"/>
<path d="M121 367q-11-35 9-63 24 0 27 32m-11 34q-25-14-36 3t-2 36" fill="#4F9B78"/>
'''),
    ("Illustrations/Editorial_Scenes/phone-content-creator.svg", "Content creator recording on phone", r'''
<circle cx="115" cy="132" r="66" fill="#F6D6C4"/><path d="M69 174q19-59 69-38t63 59" fill="none" stroke="#F4A16F" stroke-width="15" stroke-linecap="round"/>
<rect x="367" y="117" width="133" height="248" rx="22" fill="#232B3F"/><rect x="379" y="133" width="109" height="212" rx="13" fill="#D9EEF0"/><circle cx="434" cy="325" r="8" fill="#66768A"/><path d="M390 264q36-63 98-28v72h-98Z" fill="#5D98A1"/><circle cx="458" cy="185" r="25" fill="#F1C162"/>
<path d="M99 528q8-112 79-136 72 18 80 136Z" fill="#7A65A5" stroke="#2D354A" stroke-width="7"/><path d="M137 392q-10-23-5-53l34-41 54 18 12 53-21 37Z" fill="#E3B28F" stroke="#2D354A" stroke-width="6"/><path d="M130 348q-12-67 47-85 58 2 64 62l-22-14-20-21q-17 31-58 36l4 35-14 11Z" fill="#392A34"/>
<path d="m144 505-38 31m133-28 38 28" stroke="#E3B28F" stroke-width="15" stroke-linecap="round"/><path d="m216 408 93-39" stroke="#E3B28F" stroke-width="13" stroke-linecap="round"/><path d="M286 351q23-35 47 0l-14 40h-29Z" fill="#E3B28F"/><path d="M300 353h40" stroke="#E3B28F" stroke-width="9"/>
<path d="M275 170q25-30 50 0m-42 19q17-18 34 0" fill="none" stroke="#F4A16F" stroke-width="8" stroke-linecap="round"/><circle cx="293" cy="215" r="5" fill="#F4A16F"/><circle cx="331" cy="215" r="5" fill="#F4A16F"/>
'''),
    ("Illustrations/Editorial_Scenes/skater-in-the-city.svg", "Skater moving through the city", r'''
<path d="M53 112h534v378H53z" fill="#E8EFF0"/><path d="M53 352h534v138H53z" fill="#C9D9DA"/><path d="M96 145h117v207H96zm147-32h95v239h-95zm126 66h157v173H369z" fill="#D7B7A2"/><path d="M119 173h26v42h-26zm54 0h23v42h-23zm-54 71h26v42h-26zm54 0h23v42h-23zm93-91h26v48h-26zm50 0h22v48h-22zm82 56h29v44h-29zm59 0h29v44h-29zm-59 68h29v44h-29zm59 0h29v44h-29z" fill="#F7E9D4"/>
<path d="M96 475q133-42 244 0t247-6" fill="none" stroke="#F6F1E7" stroke-width="11"/>
<path d="M250 299q51-43 93-5l43 41-31 31-42-29-48 51-61-17 6-43Z" fill="#48A6B3" stroke="#29354B" stroke-width="6"/>
<path d="m339 365 59 49 71 9q17 2 15 13-2 11-18 11l-81-6-73-47m-65-14-58 48-57 10q-13 2-11 14 2 10 16 8l76-9 74-45" fill="#D59A79" stroke="#29354B" stroke-width="6" stroke-linejoin="round"/>
<path d="m248 310-14-62-53-43q-10-9-3-17 8-9 19-2l70 44 40 65m61 8 46-42 24-54q5-12 15-8 11 4 7 17l-21 67-48 50" fill="#D59A79" stroke="#29354B" stroke-width="6" stroke-linejoin="round"/>
<path d="M251 290q-8-28 8-47l39-22 36 17 9 35-29 30Z" fill="#D59A79" stroke="#29354B" stroke-width="5"/><path d="M247 248q-7-53 38-63 45 4 49 51l-21-10-18-17-32 29Z" fill="#352C38"/>
<path d="m166 446 42-12 9 19-43 10zm252 0 42-9 7 19-42 10z" fill="#28354C"/><circle cx="188" cy="471" r="11" fill="#E7645B"/><circle cx="440" cy="469" r="11" fill="#E7645B"/>
'''),
    ("Illustrations/Editorial_Scenes/chef-finishing-a-dish.svg", "Chef finishing a plated dish", r'''
<path d="M77 438h490v26H77z" fill="#B97853"/><path d="M112 464v103m425-103v103" stroke="#475269" stroke-width="16"/>
<path d="M206 428q10-112 78-133 70 18 83 133Z" fill="#477B77" stroke="#28354A" stroke-width="7"/><path d="M244 314q-10-23-5-48l33-42 54 18 11 47-20 37Z" fill="#C88D6D" stroke="#28354A" stroke-width="6"/>
<path d="M235 269q-13-49 21-70-11-43 31-46 46 4 48 46 37 21 18 70-20-18-60-15-41-4-58 15Z" fill="#F8F7F3" stroke="#28354A" stroke-width="6"/>
<path d="M237 267q-3-53 44-66 46-7 61 42l-20-10-22-17q-17 29-57 36l5 27Z" fill="#382F37"/>
<path d="m245 420-52 25m166-37 52 15" stroke="#C88D6D" stroke-width="14" stroke-linecap="round"/><path d="M342 380h115q28 0 28 27H318q0-27 24-27Z" fill="#E9F2F1" stroke="#28354A" stroke-width="6"/><ellipse cx="400" cy="377" rx="44" ry="13" fill="#E3A45C"/><path d="M378 378q18-25 36 0-17 17-36 0Z" fill="#4A9B77"/><circle cx="398" cy="375" r="8" fill="#D45F58"/>
<path d="M92 270h113" stroke="#E7E4DC" stroke-width="7" stroke-linecap="round"/><path d="M103 258v-54h89v54" fill="#D8E5E2" stroke="#28354A" stroke-width="5"/><path d="M123 240q25-26 50 0" fill="none" stroke="#6FA89F" stroke-width="7"/>
'''),
    ("Illustrations/Editorial_Scenes/gardener-at-work.svg", "Gardener tending plants", r'''
<path d="M73 414q90-56 191-13t213-27q63-19 91 11v176H73Z" fill="#D8E6D8"/><path d="M0 496q118-61 246-11t394-13v168H0Z" fill="#7EAA83"/><circle cx="489" cy="135" r="55" fill="#F4C56D"/>
<path d="M136 467q14-89 75-108 61 18 69 108Z" fill="#6D829E" stroke="#29364C" stroke-width="6"/><path d="M173 356q-8-22-3-46l30-36 51 17 11 47-20 32Z" fill="#A96F53" stroke="#29364C" stroke-width="5"/><path d="M166 314q-7-61 46-74 48 2 57 52l-22-8-18-18q-17 27-54 32l4 30-13 9Z" fill="#302B32"/>
<path d="M158 444q-27 26-45 46m156-60 39 46" stroke="#A96F53" stroke-width="13" stroke-linecap="round"/><path d="M119 498q-27-34-8-58 21 4 26 28 11-28 31-18 2 29-39 48Zm228-96q-25-31-7-58 21 3 26 26 10-27 30-17 2 29-39 49Zm117 2q-24-34-5-58 20 5 24 28 12-25 31-13 0 28-39 43Z" fill="#4E936B" stroke="#315D4D" stroke-width="4"/>
<path d="M318 506h138l-19 71H338Z" fill="#C46F50"/><path d="M328 514h118" stroke="#E9B083" stroke-width="8"/><path d="M391 494q-17-46 13-78 34 26 18 78m-17-24q-36-35-53-15 9 32 53 37m16-28q31-35 50-13-7 31-51 39" fill="#61A270"/>
'''),
    ("Graphics/Product_Cutouts/smartphone-coral.svg", "Coral smartphone product illustration", r'''
<ellipse cx="322" cy="553" rx="156" ry="22" fill="#DCE5EA"/><path d="M230 67q0-25 25-25h143q25 0 25 25v466q0 25-25 25H255q-25 0-25-25Z" fill="#1C263B"/><path d="M244 87h165v413H244z" rx="12" fill="#E9F2F0"/><path d="M244 325q73-139 165-60v175H244Z" fill="#4A9BA5"/><circle cx="364" cy="177" r="51" fill="#F3C465"/><path d="M244 389q50-42 101-5t64-7v123H244Z" fill="#E87862"/><path d="M279 286q-30-55 9-96 50-32 83 6 22 27 13 68l-48-19-22 41Z" fill="#695A97" opacity=".88"/><rect x="296" y="56" width="54" height="6" rx="3" fill="#748399"/><circle cx="367" cy="59" r="4" fill="#748399"/><circle cx="323" cy="518" r="6" fill="#728096"/>
'''),
    ("Graphics/Product_Cutouts/studio-headphones.svg", "Studio headphones", r'''
<path d="M176 322V245q0-148 145-148t145 148v77" fill="none" stroke="#26334B" stroke-width="37" stroke-linecap="round"/><path d="M187 248q-54-14-67 34l-6 100q0 31 31 34l31 4q26 3 30-25l12-104q4-31-31-43Zm268 0q54-14 67 34l6 100q0 31-31 34l-31 4q-26 3-30-25l-12-104q-4-31 31-43Z" fill="#E78263" stroke="#26334B" stroke-width="8" stroke-linejoin="round"/><path d="m167 281-10 98m313-98 10 98" stroke="#F3B06A" stroke-width="13" stroke-linecap="round"/><path d="M214 185q33-61 107-61t107 61" fill="none" stroke="#74849A" stroke-width="6"/>
'''),
    ("Graphics/Product_Cutouts/sneaker-studio.svg", "Technical running sneaker illustration", r'''
<ellipse cx="332" cy="495" rx="239" ry="18" fill="#DCE5EA"/><path d="M75 377q41-15 67-78l48-115q13-28 40-13l70 46q45 27 80 72l93 59q42 27 63 61l8 21q4 28-32 34H112q-40-4-40-38Z" fill="#F1F2EC" stroke="#263149" stroke-width="9" stroke-linejoin="round"/><path d="m186 289 109 50-37 33-94-48m117-86 73 70-57 28-82-41" fill="#58A8B4" stroke="#263149" stroke-width="7" stroke-linejoin="round"/><path d="m203 216 88 75m-73-89 85 72m-66-88 82 66" stroke="#E87E62" stroke-width="12" stroke-linecap="round"/><path d="M81 422q101 14 200 0t260 10" fill="none" stroke="#E7AA58" stroke-width="9"/><path d="M124 463q180 15 337-4" stroke="#FFF" stroke-width="7" stroke-linecap="round"/><path d="m305 365 73-9m-64 28 88-7m-76 28 94-5" stroke="#53647D" stroke-width="6" stroke-linecap="round"/><path d="M137 401q32-30 66-1" fill="none" stroke="#263149" stroke-width="6"/>
'''),
    ("Graphics/Product_Cutouts/mirrorless-camera.svg", "Mirrorless camera", r'''
<path d="M100 210q0-23 23-23h88l25-39h119l30 39h90q25 0 25 25v196q0 24-25 24H123q-23 0-23-24Z" fill="#35445B" stroke="#222D42" stroke-width="9"/><path d="M121 226h339v160H121z" fill="#26334B"/><circle cx="289" cy="304" r="91" fill="#EBF1ED" stroke="#1E2A3F" stroke-width="10"/><circle cx="289" cy="304" r="68" fill="#5C9EAA" stroke="#E5E8DF" stroke-width="10"/><circle cx="289" cy="304" r="44" fill="#27334B"/><circle cx="274" cy="287" r="13" fill="#A7D7D7"/><rect x="398" y="205" width="39" height="14" rx="5" fill="#E5AA58"/><circle cx="145" cy="205" r="9" fill="#E57C62"/><path d="M152 406h294" stroke="#77869A" stroke-width="6"/>
'''),
    ("Graphics/Product_Cutouts/open-laptop.svg", "Laptop with editorial display", r'''
<ellipse cx="320" cy="481" rx="247" ry="22" fill="#DCE5E9"/><path d="M167 111q0-20 20-20h247q20 0 20 20v268H167Z" fill="#29364C"/><rect x="183" y="107" width="234" height="249" rx="7" fill="#D7E8E6"/><circle cx="300" cy="135" r="51" fill="#F0C36A"/><path d="M183 294q69-112 130-42t104-40v144H183Z" fill="#579AA2"/><path d="m188 303 71-56 41 39 56-60 61 54v76H188Z" fill="#E88463"/><path d="M120 379h380l49 50q-6 21-31 21H96q-24 0-30-20Z" fill="#AEBBC7" stroke="#29364C" stroke-width="7"/><path d="M267 399h93l15 24H251Z" fill="#77879B"/><path d="M119 437h383" stroke="#E9EFF1" stroke-width="7"/>
'''),
    ("Graphics/Product_Cutouts/instant-camera.svg", "Instant film camera", r'''
<path d="M101 169q0-20 20-20h65l26-42h164l28 42h75q20 0 20 20v290q0 20-20 20H121q-20 0-20-20Z" fill="#E8E8DD" stroke="#28354A" stroke-width="9"/><path d="M126 179h328v185H126z" fill="#F5B04F"/><path d="M126 316q89-104 160-29 75-110 168-28v105H126Z" fill="#4C9BA3"/><circle cx="290" cy="251" r="72" fill="#F4F0E3" stroke="#28354A" stroke-width="8"/><circle cx="290" cy="251" r="51" fill="#579AA6"/><circle cx="290" cy="251" r="26" fill="#26344B"/><path d="M159 388h258v68H159z" fill="#FFFDF5"/><circle cx="422" cy="166" r="12" fill="#E66E5E"/><rect x="198" y="123" width="78" height="12" rx="6" fill="#28354A"/>
'''),
    ("Graphics/Product_Cutouts/glass-water-bottle.svg", "Reusable glass water bottle", r'''
<ellipse cx="319" cy="565" rx="116" ry="17" fill="#DCE5E8"/><path d="M275 74h91v58l33 46v323q0 25-25 25H265q-25 0-25-25V178l35-46Z" fill="#D8EFEE" stroke="#354A5E" stroke-width="8"/><path d="M254 324h137v173q0 19-19 19h-99q-19 0-19-19Z" fill="#55B2B1" opacity=".82"/><path d="M275 76h91v41h-91z" fill="#E68565" stroke="#354A5E" stroke-width="8"/><path d="M259 194q46 18 123 0m-124 22q49 19 125 0" fill="none" stroke="#FFF" stroke-width="8" opacity=".68"/><path d="M294 387q25-42 49 0-12 21-25 37-13-16-24-37Z" fill="#F3F5EC"/><path d="M285 455q34-14 66 0" fill="none" stroke="#E9F4EF" stroke-width="7" stroke-linecap="round"/>
'''),
    ("Graphics/Artistic_Marks/blue-handprint.svg", "Expressive blue painted handprint", r'''
<g fill="#179CE5"><path d="M295 416q-43-6-62-53l-71-112q-13-21 4-33 18-13 34 8l66 78-56-132q-10-24 12-33 20-8 32 17l62 120-37-151q-5-25 19-30 23-4 29 23l37 145-11-132q-2-25 22-27 23-2 25 26l15 148 23-105q6-24 29-17 22 7 15 32l-41 194q-8 42-46 55l-23 54-113-5Z"/><path d="M118 241q22-16 39 5l18 26-45 30-21-25q-18-20 9-36Zm391-51q21 3 21 27l-4 38-53-4 3-36q2-28 33-25ZM204 457q15 18-2 35l-26 24-34-40 24-21q22-19 38 2Z"/></g>
<g fill="#179CE5" opacity=".88"><circle cx="115" cy="315" r="7"/><circle cx="499" cy="314" r="9"/><circle cx="468" cy="405" r="6"/><circle cx="176" cy="180" r="5"/><path d="m98 381 14-11 7 15-15 7Zm390-213 17-7 4 17-16 5Z"/></g>
'''),
    ("Graphics/Artistic_Marks/painterly-rainbow.svg", "Hand-painted rainbow brush marks", r'''
<path d="M72 376a248 248 0 0 1 496 0" fill="none" stroke="#F0788D" stroke-width="42" stroke-linecap="round"/><path d="M118 378a202 202 0 0 1 404 0" fill="none" stroke="#F4A94E" stroke-width="37" stroke-linecap="round"/><path d="M158 380a162 162 0 0 1 324 0" fill="none" stroke="#F5D35F" stroke-width="34" stroke-linecap="round"/><path d="M197 381a123 123 0 0 1 246 0" fill="none" stroke="#54B9A1" stroke-width="31" stroke-linecap="round"/><path d="M232 383a88 88 0 0 1 176 0" fill="none" stroke="#55A7D6" stroke-width="27" stroke-linecap="round"/><path d="M72 386a248 248 0 0 1 496-10" fill="none" stroke="#FFF" stroke-width="3" stroke-dasharray="11 13" opacity=".35"/><path d="M89 400q-35 5-44 31m483-33q31 8 39 28" fill="none" stroke="#F0788D" stroke-width="11" stroke-linecap="round"/>
'''),
    ("Graphics/Artistic_Marks/coral-and-cobalt-splatter.svg", "Coral and cobalt paint splatter", r'''
<path d="M79 351q15-50 65-52 17-60 73-45 44-63 91-16 54-39 90 9 68-15 77 42 56 25 26 72-27 43-99 42-50 38-93 10-63 48-104-4-76 4-89-58-65-4-37-55Z" fill="#F47762" opacity=".95"/><path d="M247 268q27-43 74-20 22-58 73-43 38 11 42 52 54-12 64 30 6 44-50 60-33 40-73 15-50 33-71-12-58 2-59-41-39-19 0-41Z" fill="#107FC2"/><path d="m306 245 7-43m73 26 24-48m-149 148-40 8m282-31 47 4m-127 50 12 47m-192-103-29-21m219-97 27-24" fill="none" stroke="#0D64A4" stroke-width="12" stroke-linecap="round"/><g fill="#F47762"><circle cx="115" cy="224" r="11"/><circle cx="181" cy="194" r="7"/><circle cx="209" cy="397" r="12"/><circle cx="489" cy="218" r="9"/><circle cx="548" cy="333" r="8"/><circle cx="413" cy="443" r="10"/><path d="m126 287 14-28 9 31Zm400 83 19-20 4 30Z"/></g><g fill="#107FC2"><circle cx="263" cy="188" r="8"/><circle cx="343" cy="175" r="7"/><circle cx="526" cy="254" r="10"/><circle cx="172" cy="348" r="9"/><circle cx="286" cy="443" r="8"/></g>
'''),
    ("Graphics/Artistic_Marks/soft-sky-wash.svg", "Soft blue watercolor cloud", r'''
<defs><filter id="wash" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency=".018 .038" numOctaves="2" seed="8" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="27" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="sky"><stop stop-color="#77BDEB" stop-opacity=".72"/><stop offset=".62" stop-color="#A8D4EE" stop-opacity=".48"/><stop offset="1" stop-color="#D8EEF8" stop-opacity="0"/></radialGradient></defs><path d="M70 302q12-93 111-92 34-90 130-57 81-66 151 8 92-19 99 64 64 55 2 104-84 41-163 10-79 69-144 15-115 51-157-23-68 19-29-29Z" fill="url(#sky)" filter="url(#wash)"/><path d="M126 282q47-53 94-5m88-76q46-24 86 14m-70 87q74-39 123-2" fill="none" stroke="#FFF" stroke-width="18" stroke-linecap="round" opacity=".28" filter="url(#wash)"/>
'''),
    ("Graphics/Artistic_Marks/pink-handprint.svg", "Expressive pink painted handprint", r'''
<g fill="#EF4C9A"><path d="M298 408q-38 0-52-43l-56-92q-13-22 4-34 18-12 33 10l51 68-39-125q-7-25 14-31 22-6 31 20l43 115-18-142q-3-26 21-28 23-2 25 25l18 135 2-126q0-26 24-26 23 0 23 26l-2 138 28-95q8-24 30-15 21 9 11 34l-49 161q-13 39-48 49l-30 62-105-29Z"/><path d="M114 228q22-12 36 11l14 24-43 24-18-22q-14-21 11-37Zm393-35q22 5 18 30l-7 31-51-12 7-30q6-26 33-19ZM202 451q14 21-5 36l-30 20-27-44 27-18q22-15 35 6Z"/></g><g fill="#EF4C9A" opacity=".8"><circle cx="127" cy="344" r="9"/><circle cx="490" cy="329" r="12"/><circle cx="441" cy="418" r="8"/><circle cx="201" cy="166" r="7"/><circle cx="533" cy="244" r="5"/><path d="m89 278 17-8 3 18-18 4Zm398-117 19-3-2 17-18 1Z"/></g>
'''),
    ("Graphics/Artistic_Marks/organic-gradient-ribbon.svg", "Layered flowing gradient ribbon", r'''
<defs><linearGradient id="r1" x1=".1" y1=".2" x2=".9" y2=".8"><stop stop-color="#F27478"/><stop offset=".48" stop-color="#F1A64E"/><stop offset="1" stop-color="#F3D66A"/></linearGradient><linearGradient id="r2" x1=".9" y1=".1" x2=".1" y2=".9"><stop stop-color="#1B9BC5"/><stop offset=".55" stop-color="#5363B7"/><stop offset="1" stop-color="#9D5CB5"/></linearGradient></defs><path d="M59 354q93-231 209-148 80 58 154 36 86-26 135 37-81-35-151 8-94 58-193 1-80-46-154 66Z" fill="url(#r1)"/><path d="M57 389q95-216 210-114 75 66 159 41 73-22 137 38-93-38-160 10-91 65-187 4-81-50-159 21Z" fill="url(#r2)"/><path d="M74 359q79-115 152-70m63 22q75 44 136 1m-257 87q63-65 115-30" fill="none" stroke="#FFF" stroke-width="8" stroke-linecap="round" opacity=".38"/>
'''),
    ("Graphics/Artistic_Marks/botanical-branch.svg", "Minimal botanical branch illustration", r'''
<path d="M122 520Q253 391 258 267 268 151 445 78" fill="none" stroke="#536A55" stroke-width="9" stroke-linecap="round"/><g fill="#65A078" stroke="#3D604D" stroke-width="4"><path d="M213 411q-104-26-93-105 82 5 108 75Zm42-92q-19-97 49-126 37 74-22 137Zm41-112q-12-85 55-116 38 66-28 128Zm-81 140q-91-41-62-109 72 20 79 80Zm84-187q4-71 61-94 24 63-44 104Z"/></g><g fill="#D78C76"><circle cx="153" cy="276" r="10"/><circle cx="272" cy="205" r="9"/><circle cx="326" cy="148" r="8"/><circle cx="214" cy="357" r="7"/></g><path d="m447 80 12-31m-19 32 33-14" stroke="#3D604D" stroke-width="7" stroke-linecap="round"/>
'''),
    ("Graphics/Artistic_Marks/abstract-cobalt-burst.svg", "Cobalt ink burst", r'''
<path d="M317 288q14-82 54-68 36 13-2 72 55-59 78-29 26 34-56 64 91-21 95 18 4 43-90 27 83 33 57 67-27 33-78-43 22 86-20 91-42 5-30-82-27 93-65 79-40-14 18-87-73 62-96 28-22-33 62-61-90 15-92-25-2-39 88-20-82-34-53-70 28-34 74 47-16-88 27-90 42-2 27 82 36-83 71-62 33 19-43 85Z" fill="#166FB2"/><g fill="#166FB2"><circle cx="125" cy="244" r="13"/><circle cx="171" cy="165" r="8"/><circle cx="485" cy="167" r="11"/><circle cx="544" cy="256" r="7"/><circle cx="498" cy="435" r="13"/><circle cx="163" cy="436" r="8"/><path d="m102 354 24-13 7 22-24 7Zm422-212 21-8 5 21-20 5Z"/></g><path d="m319 248 8 56 49-31-31 51 58 13-59 4 24 53-39-45-24 53 10-60-57 11 51-30-45-36 53 23Z" fill="#A4D4E3" opacity=".8"/>
'''),
]


def write_asset(relative: str, title: str, body: str) -> None:
    path = ROOT / relative
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" role="img" aria-labelledby="title desc">
<title id="title">{escape(title)}</title><desc id="desc">Original Pixelify editorial illustration; transparent outside the artwork.</desc>
{body.strip()}
</svg>\n''',
        encoding="utf-8",
    )


def main() -> None:
    for relative, title, body in ASSETS:
        write_asset(relative, title, body)
    manifest_path = ROOT / "asset-manifest.json"
    if manifest_path.exists():
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    else:
        data = {"title": "Pixelify Real Assets", "version": 1, "assets": []}
    entries = data.setdefault("assets", [])
    existing = {entry.get("path") for entry in entries}
    for relative, title, _ in ASSETS:
        if relative in existing:
            continue
        domain, category = relative.split("/", 2)[:2]
        entries.append({
            "domain": domain,
            "category": category,
            "name": title,
            "path": relative,
            "format": "svg",
            "style": "curated-editorial",
        })
    entries.sort(key=lambda item: (item.get("domain", ""), item.get("category", ""), item.get("name", "")))
    data["total_assets"] = len(entries)
    data["description"] = "Original local vector art, animations, and synthesized audio for Pixelify. No external media files are embedded."
    manifest_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Added or preserved {len(ASSETS)} individually art-directed SVG assets under {ROOT}.")


if __name__ == "__main__":
    main()
