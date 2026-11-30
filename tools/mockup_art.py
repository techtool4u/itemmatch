import re, math
S = "/tmp/claude-0/-home-user/a552bee2-bdc5-584c-91b7-0c7eb587d3f0/scratchpad"
P = "/home/user/sort-game-plan/index.html"

# ---------- gradients ----------
G = []
def cyl(id, d, m, l):
    G.append(f'<linearGradient id="{id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{d}"/><stop offset=".28" stop-color="{m}"/><stop offset=".42" stop-color="{l}"/><stop offset=".68" stop-color="{m}"/><stop offset="1" stop-color="{d}"/></linearGradient>')
def rad(id, a, b, c, cx=".35", cy=".3"):
    G.append(f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r=".75"><stop offset="0" stop-color="{a}"/><stop offset=".55" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></radialGradient>')
def lin(id, a, b, vertical=True):
    x2, y2 = ("0", "1") if vertical else ("1", "0")
    G.append(f'<linearGradient id="{id}" x1="0" y1="0" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')

cyl("cBrown", "#2a0d08", "#5e1f12", "#9a3f26")
cyl("cRed", "#9c0f1b", "#e3303b", "#ff8080")
cyl("cGreen", "#2f7d1d", "#5cc43a", "#b4f58a")
cyl("cOrange", "#b84f08", "#ff8a2c", "#ffd08f")
cyl("cBlue", "#1857b8", "#3b9cff", "#a8d6ff")
cyl("cPink", "#b8134f", "#ff5a8a", "#ffb3cb")
cyl("cPurple", "#4b1fa8", "#8b5cf6", "#c9b2ff")
cyl("cTan", "#a8692a", "#e0a85c", "#f8d79c")
cyl("cSilver", "#7d8a9c", "#cfd8e4", "#ffffff")
cyl("cCup", "#14603a", "#2fa86a", "#8de8b4")
cyl("cKraft", "#b5773a", "#dfa868", "#f6d29f")
cyl("cYellow", "#c98a00", "#ffc928", "#fff09a")
rad("rMint", "#eaffe2", "#8be27a", "#3a9c45")
rad("rBun", "#ffe0a6", "#eda24a", "#b8661e")
rad("rChick", "#ffd98f", "#e58f32", "#a3541a")
rad("rGold", "#fff4b8", "#ffcc33", "#c98400")
rad("rHeart", "#ffb0b0", "#ff3d5a", "#b0122d")
rad("rBear", "#f0c08a", "#c17f40", "#7d4a20")
rad("rBulb", "#fffbe0", "#ffe14d", "#e5a800")
rad("rGlove", "#ffffff", "#f1f1f5", "#c9c9d6")
lin("lGold", "#ffe680", "#ffae00")
lin("lCarton", "#ffffff", "#e8eef7")
lin("lCartonP", "#ffffff", "#ffe4ee")
lin("lCap", "#4fd67a", "#1f9a4a")
lin("lBlueBox", "#6bb8ff", "#2b78e0")
lin("lChest", "#b07cff", "#6a3fe0")

HL = 'fill="#fff" opacity=".45"'
SH = '<ellipse cx="32" cy="61" rx="13" ry="2.6" fill="#5a2a0a" opacity=".22"/>'

def soda(label, cap="cRed", body="cBrown", band="cRed"):
    return f'''{SH}<path d="M27 6h10v7c0 3 6 6 6 13v30a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V26c0-7 6-10 6-13z" fill="url(#{body})"/>
<rect x="26.5" y="2.5" width="11" height="6" rx="1.5" fill="url(#{cap})"/><rect x="21" y="32" width="22" height="14" fill="url(#{band})"/>
<text x="32" y="41.8" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="7" fill="#fff">{label}</text>
<rect x="24.3" y="20" width="2.6" height="36" rx="1.3" {HL}/>'''
def lolly(body):
    return f'''{SH}<rect x="29.5" y="42" width="5" height="18" rx="2.2" fill="#e8c38c"/><path d="M20 17a12 12 0 0 1 24 0v25a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="url(#{body})"/>
<path d="M20 17a12 12 0 0 1 24 0v5H20z" fill="#fff" opacity=".18"/><rect x="23.5" y="12" width="3" height="28" rx="1.5" {HL}/>'''
def carton(front, band, label, accent):
    return f'''{SH}<path d="M42 26l7-5v33l-7 5z" fill="#c4d0df"/><path d="M29 15l7-5 13 11-7 5z" fill="#dbe4ef"/><path d="M29 15l7-5v-3l-7 5z" fill="#b5c3d6"/>
<path d="M15 26h27v33H15z" fill="url(#{front})"/><path d="M15 26l14-11 13 11z" fill="#f6f9fd"/><path d="M15 41h27v13H15z" fill="url(#{band})"/>
<text x="28.5" y="50.5" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="7.5" fill="#fff">{label}</text>{accent}
<rect x="17.5" y="28" width="2.5" height="28" rx="1.2" {HL}/>'''
def can(body, label, txt, fruit):
    return f'''{SH}<rect x="19" y="12" width="26" height="46" rx="4" fill="url(#{body})"/><path d="M19 29c8-4 18 4 26 0v12c-8 4-18-4-26 0z" fill="#fff" opacity=".92"/>
<text x="32" y="38.6" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="7" fill="{txt}">{label}</text>{fruit}
<ellipse cx="32" cy="12.5" rx="13" ry="3.4" fill="url(#cSilver)"/><rect x="19" y="54" width="26" height="4.5" rx="2" fill="url(#cSilver)"/><rect x="22.5" y="16" width="2.6" height="36" rx="1.3" {HL}/>'''

SYM = {
"soda": soda("FIZZO"),
"lime": soda("LIMO", "cGreen", "cGreen", "cYellow").replace('fill="#fff">LIMO', 'fill="#2f7d1d">LIMO'),
"lollyG": lolly("cGreen"),
"lollyP": lolly("cPink"),
"cone": f'''{SH}<path d="M21 30h22L33.5 60h-3z" fill="url(#cTan)"/><path d="M24 35l14 7M26.5 43l9 5M40 35l-14 7M37.5 43l-9 5" stroke="#a86a28" stroke-width="1.4" opacity=".55"/>
<path d="M18 31c-2-11 5-19 14-19s16 8 14 19c-3 3-6 0-9 2-3 2-7 2-10 0-3-2-6 1-9-2z" fill="url(#rMint)"/><ellipse cx="25" cy="20" rx="4" ry="2.4" fill="#fff" opacity=".6" transform="rotate(-30 25 20)"/>''',
"milk": carton("lCarton", "cBlue", "MILK", '<ellipse cx="21" cy="32" rx="3" ry="2" fill="#2d2d33"/><ellipse cx="35" cy="34" rx="2.2" ry="1.6" fill="#2d2d33"/><ellipse cx="27" cy="37" rx="1.5" ry="1.1" fill="#2d2d33"/>'),
"juice": carton("lCartonP", "cPink", "JUICY", '<path d="M28.5 39c-4-3-5-7-3-9 1.5-1 2.5 0 3 .6.5-.6 1.5-1.6 3-.6 2 2 1 6-3 9z" fill="#ff3d5f"/><path d="M26 30l2.5 1 2.5-1-1 2h-3z" fill="#4cc95a"/>'),
"canG": can("cGreen", "ZESTA", "#2f7d1d", '<circle cx="32" cy="47" r="4" fill="#d6ff7a" stroke="#fff" stroke-width="1.2"/>'),
"canO": can("cOrange", "SUNNY", "#d9600c", '<circle cx="32" cy="47" r="4" fill="#ffd34d" stroke="#fff" stroke-width="1.2"/>'),
"burger": f'''{SH}<path d="M14 46h36v6a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill="url(#rBun)"/><rect x="12" y="39" width="40" height="8.5" rx="4.2" fill="#6b3a1e"/>
<path d="M13 38h38l-6 6-4-3-5 4-5-4-5 4-5-4-4 3z" fill="#ffc72c"/><path d="M12 37.5c3-3 5 1 8-1s5 1 8-1 5 1 8-1 5 1 8-1 4 2 6 2v2H12z" fill="#5cc43a"/>
<path d="M13 36c0-12 9-20 19-20s19 8 19 20z" fill="url(#rBun)"/><g fill="#fff6dd"><ellipse cx="24" cy="25" rx="1.8" ry="1"/><ellipse cx="33" cy="22" rx="1.8" ry="1"/><ellipse cx="40" cy="28" rx="1.8" ry="1"/><ellipse cx="29" cy="30" rx="1.8" ry="1"/></g>''',
"bucket": f'''{SH}<ellipse cx="22" cy="23" rx="8" ry="6.5" fill="url(#rChick)"/><ellipse cx="42" cy="23" rx="8" ry="6.5" fill="url(#rChick)"/><ellipse cx="32" cy="19" rx="8.5" ry="7" fill="url(#rChick)"/>
<circle cx="47" cy="15" r="2.6" fill="#fff8ec"/><circle cx="49" cy="17" r="2.2" fill="#fff8ec"/>
<path d="M16 30h32l-4 28H20z" fill="url(#cRed)"/><path d="M24 30h5.5l-.4 28h-4z M35 30h5.5l-1.8 28h-4z" fill="#fff"/><rect x="14" y="27" width="36" height="5" rx="2.5" fill="url(#cSilver)"/>''',
"coffee": f'''{SH}<path d="M19 22h26l-3 34a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3z" fill="url(#cCup)"/><path d="M20.4 33h23.2l-1 11H21.4z" fill="#8a5a33"/>
<rect x="16" y="16" width="32" height="7" rx="3" fill="#33333a"/><path d="M19 16c1-4 4-6 13-6s12 2 13 6z" fill="#4a4a54"/><rect x="23" y="24" width="2.6" height="30" rx="1.3" {HL}/>''',
"gift": f'''{SH}<rect x="14" y="28" width="36" height="31" rx="3" fill="url(#lBlueBox)"/><rect x="12" y="21" width="40" height="9" rx="3" fill="#7cc2ff"/>
<rect x="29" y="21" width="6" height="38" fill="#fff"/><path d="M32 21c-8-10-17-6-13-1 2 2 8 2 13 1zM32 21c8-10 17-6 13-1-2 2-8 2-13 1z" fill="#fff"/><rect x="16" y="31" width="3" height="25" rx="1.5" fill="#fff" opacity=".35"/>''',
"bear": f'''{SH}<ellipse cx="32" cy="47" rx="14" ry="12" fill="url(#rBear)"/><circle cx="21" cy="18" r="5" fill="url(#rBear)"/><circle cx="43" cy="18" r="5" fill="url(#rBear)"/>
<circle cx="32" cy="28" r="12.5" fill="url(#rBear)"/><ellipse cx="32" cy="32" rx="6" ry="4.5" fill="#f6dcc0"/><circle cx="27" cy="26" r="1.8" fill="#2a1a10"/><circle cx="37" cy="26" r="1.8" fill="#2a1a10"/>
<ellipse cx="32" cy="30.5" rx="2" ry="1.4" fill="#2a1a10"/><circle cx="23" cy="55" r="4.5" fill="#f6dcc0"/><circle cx="41" cy="55" r="4.5" fill="#f6dcc0"/><path d="M26 41h12v4H26z" fill="#ff5a8a" rx="2"/>''',
"chips": f'''{SH}<path d="M16 8h32l-2 3 2 3v35l-2 3 2 3v6H16v-6l2-3-2-3V14l2-3z" fill="url(#cPurple)"/>
<text x="32" y="27" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="7.5" fill="#fff">CRUNCH</text>
<ellipse cx="26" cy="42" rx="7" ry="5" fill="#ffd34d" transform="rotate(-15 26 42)"/><ellipse cx="37" cy="44" rx="7" ry="5" fill="#ffc21a" transform="rotate(20 37 44)"/><rect x="19" y="12" width="3" height="40" rx="1.5" {HL}/>''',
# UI
"coin": f'''<circle cx="32" cy="32" r="27" fill="url(#rGold)"/><circle cx="32" cy="32" r="19" fill="none" stroke="#e09d00" stroke-width="2.5" opacity=".7"/>
<path d="M32 21l3.4 7 7.6 1-5.5 5.3 1.3 7.7L32 38.4 25.2 42l1.3-7.7L21 29l7.6-1z" fill="#f0ad00"/><ellipse cx="21" cy="19" rx="6" ry="3" fill="#fff" opacity=".7" transform="rotate(-40 21 19)"/>''',
"heart": f'''<path d="M32 57C14 45 6 34 8 22c2-9 13-13 20-7l4 4 4-4c7-6 18-2 20 7 2 12-6 23-24 35z" fill="url(#rHeart)"/><ellipse cx="19" cy="22" rx="5" ry="3" fill="#fff" opacity=".7" transform="rotate(-35 19 22)"/>''',
"star": '''<path d="M32 4l8.5 17.5 19.5 2.5-14.3 13.5 3.8 19.5L32 47.3 14.5 57l3.8-19.5L4 24l19.5-2.5z" fill="url(#lGold)"/><path d="M32 47.3 14.5 57l3.8-19.5L4 24l28 10z" fill="#e08a00" opacity=".25"/><path d="M27 18l5-10 3 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>''',
"star0": '''<path d="M32 4l8.5 17.5 19.5 2.5-14.3 13.5 3.8 19.5L32 47.3 14.5 57l3.8-19.5L4 24l19.5-2.5z" fill="#e7d6c6"/>''',
"lock": '''<path d="M20 30v-8a12 12 0 0 1 24 0v8" fill="none" stroke="url(#cSilver)" stroke-width="6"/><rect x="12" y="28" width="40" height="30" rx="8" fill="url(#lGold)"/><circle cx="32" cy="40" r="4" fill="#8a5a00"/><path d="M32 42v8" stroke="#8a5a00" stroke-width="4" stroke-linecap="round"/><rect x="16" y="31" width="20" height="4" rx="2" fill="#fff" opacity=".5"/>''',
"bulb": '''<path d="M32 5c-12 0-19 9-19 18 0 8 6 12 8 17v6h22v-6c2-5 8-9 8-17 0-9-7-18-19-18z" fill="url(#rBulb)"/><rect x="22" y="46" width="20" height="11" rx="3.5" fill="url(#cSilver)"/><path d="M22 17c2-4 5-6 9-6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>''',
"shuffle": '''<g fill="none" stroke-width="6" stroke-linecap="round"><path d="M8 20h12c12 0 14 24 26 24h4" stroke="#7b5cf0"/><path d="M8 44h12c12 0 14-24 26-24h4" stroke="#a58bff"/></g><path d="M47 11l11 9-11 9zM47 35l11 9-11 9z" fill="#7b5cf0"/>''',
"freeze": '''<g stroke="#2aa8f5" stroke-width="5.5" stroke-linecap="round" fill="none"><path d="M32 6v52M9.5 19l45 26M9.5 45l45-26"/><path d="M26 11l6 6 6-6M26 53l6-6 6 6M12 27l8-2-2-8M52 37l-8 2 2 8M12 37l8 2-2 8M52 27l-8-2 2-8"/></g><circle cx="32" cy="32" r="5" fill="#bfe9ff"/>''',
"magnet": '''<path d="M12 12h14v20a6 6 0 0 0 12 0V12h14v20a20 20 0 0 1-40 0z" fill="url(#cRed)"/><path d="M12 12h14v9H12zM38 12h14v9H38z" fill="url(#cSilver)"/><path d="M17 34c0 6 3 10 7 12" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>''',
"ticket": '''<path d="M6 18h52v9a5 5 0 0 0 0 10v9H6v-9a5 5 0 0 0 0-10z" fill="url(#lGold)"/><path d="M22 20v24" stroke="#c98400" stroke-width="2" stroke-dasharray="3 3"/><path d="M39 23l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="#fff"/>''',
"cards": '''<rect x="10" y="14" width="26" height="36" rx="5" fill="url(#lChest)" transform="rotate(-14 23 32)"/><rect x="26" y="12" width="26" height="36" rx="5" fill="#ff6fa3" transform="rotate(10 39 30)"/><path d="M39 22l2.5 5 5.5 1-4 4 1 5.5-5-2.5-5 2.5 1-5.5-4-4 5.5-1z" fill="#fff" transform="rotate(10 39 30)"/>''',
"trophy": '''<path d="M14 16H6c0 9 5 13 10 13M50 16h8c0 9-5 13-10 13" fill="none" stroke="#f0ad00" stroke-width="4"/><path d="M14 10h36v10c0 12-8 20-18 20S14 32 14 20z" fill="url(#lGold)"/><path d="M28 39h8v9h-8z" fill="#e09d00"/><rect x="18" y="47" width="28" height="10" rx="3" fill="url(#cKraft)"/><path d="M21 16c0 6 2 10 5 13" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>''',
"noads": '''<circle cx="32" cy="32" r="25" fill="#fff" stroke="#ef3e55" stroke-width="6"/><text x="32" y="40" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="21" fill="#4a2e1f">AD</text><path d="M15 15l34 34" stroke="#ef3e55" stroke-width="6" stroke-linecap="round"/>''',
"chest": '''<path d="M8 28c0-12 10-18 24-18s24 6 24 18z" fill="#b48cff"/><rect x="8" y="28" width="48" height="27" rx="4" fill="url(#lChest)"/><path d="M8 33h48" stroke="#ffcc33" stroke-width="5"/><rect x="27" y="28" width="10" height="13" rx="2.5" fill="url(#lGold)"/><path d="M15 17c3-2 7-3 10-3" fill="none" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>''',
"clock": '''<path d="M12 15l8-6M52 15l-8-6" stroke="#ef3e55" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="35" r="23" fill="url(#cRed)"/><circle cx="32" cy="35" r="18" fill="#fff"/><path d="M32 23v12l8 5" fill="none" stroke="#4a2e1f" stroke-width="4" stroke-linecap="round"/>''',
"pause": '''<rect x="19" y="15" width="9" height="34" rx="3" fill="#fff"/><rect x="36" y="15" width="9" height="34" rx="3" fill="#fff"/>''',
"cart": '''<path d="M6 12h9l7 28h26l6-20H18" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="50" r="5" fill="#fff"/><circle cx="45" cy="50" r="5" fill="#fff"/>''',
"play": '''<path d="M20 12l32 20-32 20z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>''',
"x": '''<path d="M18 18l28 28M46 18 18 46" stroke="#fff" stroke-width="8" stroke-linecap="round"/>''',
"check": '''<path d="M12 33l13 13 27-28" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>''',
"pile": '''<ellipse cx="32" cy="51" rx="24" ry="8" fill="#d18f00"/><ellipse cx="32" cy="45" rx="24" ry="8" fill="url(#rGold)"/><ellipse cx="32" cy="37" rx="20" ry="7" fill="url(#rGold)"/><ellipse cx="32" cy="29" rx="15" ry="6" fill="url(#rGold)"/><ellipse cx="32" cy="21" rx="10" ry="4.5" fill="#ffe680"/>''',
"skin": '''<rect x="8" y="14" width="48" height="38" rx="5" fill="#ffb0d0"/><rect x="12" y="18" width="40" height="13" rx="2" fill="#ff8cbc"/><rect x="12" y="35" width="40" height="13" rx="2" fill="#ff8cbc"/><rect x="8" y="50" width="48" height="5" rx="2" fill="#e05a9a"/>''',
"gearbag": '',
}
SYM.pop("gearbag")

# mascot: original shopping-bag shopkeeper "Pip"
MASCOT = '''<svg class="mascot" viewBox="0 0 140 160">
<ellipse cx="70" cy="152" rx="34" ry="5" fill="#5a2a0a" opacity=".2"/>
<path d="M54 128v16M86 128v16" stroke="#3b6fd9" stroke-width="9" stroke-linecap="round"/>
<path d="M44 144c0-5 6-7 12-7s8 3 8 7z M96 144c0-5-6-7-12-7s-8 3-8 7z" fill="#ef3e55"/>
<path d="M32 50h76l-6 76a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8z" fill="url(#cKraft)"/>
<path d="M32 50h76v11H32z" fill="#c98a4b"/><path d="M32 61h76" stroke="#e8b57c" stroke-width="2"/>
<path d="M36 98c-14-4-22-16-22-28" fill="none" stroke="#dfa868" stroke-width="8" stroke-linecap="round"/><circle cx="14" cy="66" r="8" fill="url(#rGlove)"/>
<path d="M104 96c10 0 16-6 18-14" fill="none" stroke="#dfa868" stroke-width="8" stroke-linecap="round"/>
<use href="#g-milk" x="104" y="52" width="34" height="34"/><circle cx="121" cy="82" r="7.5" fill="url(#rGlove)"/>
<path d="M40 50c0-18 14-28 31-28s31 10 31 28z" fill="url(#lCap)"/><path d="M68 48h44c5 0 5 8 0 8H68z" fill="#178a3f"/><circle cx="71" cy="23" r="4" fill="#178a3f"/>
<path d="M50 36c4-6 10-9 16-9" fill="none" stroke="#fff" stroke-width="3.5" opacity=".5" stroke-linecap="round"/>
<ellipse cx="57" cy="82" rx="10" ry="12" fill="#fff"/><ellipse cx="85" cy="82" rx="10" ry="12" fill="#fff"/>
<circle cx="59" cy="84" r="6" fill="#2a1a10"/><circle cx="87" cy="84" r="6" fill="#2a1a10"/><circle cx="61" cy="81" r="2.2" fill="#fff"/><circle cx="89" cy="81" r="2.2" fill="#fff"/>
<ellipse cx="46" cy="99" rx="6" ry="3.5" fill="#ff7a8a" opacity=".55"/><ellipse cx="96" cy="99" rx="6" ry="3.5" fill="#ff7a8a" opacity=".55"/>
<path d="M60 100c4 10 18 10 22 0z" fill="#8a2a1a"/><path d="M65 105c3 3 9 3 12 0-3-2-9-2-12 0z" fill="#ff7a8a"/>
<circle cx="70" cy="120" r="7" fill="#4cd97b"/><path d="M67 120l2.5 2.5 4-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
</svg>'''

defs = ('<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + ''.join(G) +
        ''.join(f'<symbol id="g-{k}" viewBox="0 0 64 64">{v}</symbol>' for k, v in SYM.items()) + '</defs></svg>')

def i(name, cls="i"):
    return f'<svg class="{cls}"><use href="#g-{name}"/></svg>'

def chains():
    links = []
    for (x0, y0, x1, y1) in [(-5, 5, 125, 105), (-5, 105, 125, 5)]:
        n = 11
        ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
        for k in range(n):
            t = k / (n - 1)
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            if k % 2 == 0:
                links.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="8" ry="4.6" transform="rotate({ang:.1f} {x:.1f} {y:.1f})" fill="none" stroke="url(#cSilver)" stroke-width="3.2"/>')
            else:
                links.append(f'<rect x="{x-7:.1f}" y="{y-1.6:.1f}" width="14" height="3.2" rx="1.6" transform="rotate({ang:.1f} {x:.1f} {y:.1f})" fill="#9aa6b8"/>')
    return f'<svg class="chains" viewBox="0 0 120 110" preserveAspectRatio="xMidYMid slice">{"".join(links)}</svg>'

def comp(front, back=(), extra="", cls=""):
    b = ''.join(f'<span>{i(x) if x else ""}</span>' for x in back) if back else '<span></span><span></span><span></span>'
    f = ''.join(f'<span>{i(x) if x else ""}</span>' for x in front)
    return f'<div class="comp {cls}"><div class="bk">{b}</div><div class="fr">{f}</div>{extra}</div>'

LOCKED = comp(["canO", "bear", "chips"], [], f'<div class="locked">{chains()}<div class="padl">{i("lock","pli")}<b>4</b></div><div class="adpill"><span>AD</span>{i("play","tiny")} Unlock</div></div>', "lk")

def hud_play(t="1:24", low=False):
    return f'''<div class="tophud"><div class="rbtn orange">{i("pause")}</div>
<div class="timerbox{' low' if low else ''}">{i("clock","ti")}<b>{t}</b></div><div class="lvtag">Level 45</div></div>'''

cab_full = ''.join([
    comp(["soda", "soda", "lollyG"], ["coffee", "milk", None]),
    comp(["juice", "bear", "juice"], ["cone", None, "gift"]),
    comp(["cone", "canG", "cone"], ["burger", "soda", None]),
    comp(["milk", "milk", None], ["lollyP", "bucket", "lollyP"]),
    comp(["burger", "gift", "burger"], [None, "coffee", "chips"]),
    LOCKED,
    comp(["bucket", "lollyP", "bucket"], ["canG", None, "juice"]),
    comp(["coffee", None, "lollyG"], ["gift", "cone", None]),
])
cab_fail = ''.join([
    comp(["soda", None, "lollyG"]), comp(["juice", None, None]), comp(["cone", "canG", None]), comp([None, None, None]),
    comp([None, "gift", None]), LOCKED, comp([None, None, None]), comp(["coffee", None, None]),
])

def chip(icon, text, plus=True):
    return f'<div class="chip">{i(icon,"ci")}<b>{text}</b>{"<span class=pl>+</span>" if plus else ""}</div>'

screens = []
# 0 LOADING
screens.append(("s-load", "Loading screen: original mascot \"Pip\", the shopping-bag shopkeeper, plus the logo", f'''<div class="scr loadscr"><div class="rays"></div>
<div class="logo"><span>Pantry</span><span class="pop">Pop!</span></div>
<div class="mwrap">{MASCOT}{i("soda","fl f1")}{i("bear","fl f2")}{i("lollyP","fl f3")}{i("gift","fl f4")}</div>
<div class="loadbar"><i></i></div><div class="loadtxt">Stocking the shelves… 72%</div></div>'''))
# 1 HOME
def ev(icon, label, badge=""):
    return f'<div class="ev">{i(icon,"evi")}<small>{label}</small>{f"<span class=evb>{badge}</span>" if badge else ""}</div>'
screens.append(("s-home", "Home: lives, coins, events on both sides, level progress, banner ad on menus only", f'''<div class="scr home">
<div class="tophud spread">{chip("heart","5","")}{chip("coin","1,240")}<div class="rbtn green">{i("cart")}</div></div>
<div class="homemid">
<div class="side l">{ev("ticket","12/30","!")}{ev("cards","2d 4h")}</div>
<div class="side r">{ev("trophy","Race")}{ev("noads","Offer","%")}</div>
<div class="shopsign">Pip's Corner Shop</div>
<div class="mini-cab">{''.join(comp(x) for x in [["soda","soda","soda"],["milk","milk","milk"],["canO","canO","canO"],["juice","juice","juice"]])}</div>
<div class="homemascot">{MASCOT}</div>
</div>
<div class="lvcard"><div class="lvrow"><b>Level 45</b><span class="hardtag">HARD</span></div><div class="dots"><i class="d"></i><i class="d"></i><i class="d"></i><i class="c"></i><i></i>{i("chest","dchest")}</div></div>
<div class="playwrap"><div class="btn green big">Play</div></div>
<div class="banner"><span class="adt">Ad</span> Sponsored banner · 320×50</div></div>'''))
# 2 PLAY
screens.append(("s-play", "Gameplay: 3 goods per slot, dim back row shows what's next, chained slot opens after 4 matches or one rewarded ad", f'''<div class="scr store">
{hud_play()}
<div class="cab">{cab_full}</div>
<div class="bbar"><div class="bst">{i("bulb","bi")}<span class="cnt">2</span></div><div class="bst">{i("shuffle","bi")}<span class="cnt">1</span></div><div class="bst">{i("freeze","bi")}<span class="cnt plus">+</span></div><div class="bst">{i("magnet","bi")}<span class="cnt plus">+</span></div></div>
</div>'''))
# 3 FAIL
screens.append(("s-fail", "Out of time: continue with a rewarded ad or coins, always the player's choice", f'''<div class="scr store">
{hud_play("0:00", True)}<div class="cab">{cab_fail}</div><div class="bbar" style="visibility:hidden"><div class="bst"></div></div>
<div class="dim"><div class="panel">
<div class="ribbon red">Out of time!</div>
<div class="pbody">{i("clock","bigicon wob")}
<p class="ptxt">Only <b>5 goods</b> left.<br>So close!</p>
<div class="btn purple"><span class="adb">AD</span>{i("play","bti")} +30 seconds</div>
<div class="btn green">+60 sec · {i("coin","bti")} 900</div>
<div class="giveup">Give up · lose 1 {i("heart","tiny")}</div></div></div></div></div>'''))
# 4 WIN
conf = ''.join(f'<i class="cf" style="left:{x}%;top:{y}%;background:{c};transform:rotate({r}deg)"></i>' for x, y, c, r in
  [(8,10,"#ffc928",20),(20,5,"#ff6fa3",-30),(34,14,"#4fb0ff",45),(62,6,"#4cd97b",10),(78,12,"#ef3e55",-20),(90,5,"#a58bff",35),(14,24,"#4fb0ff",-10),(86,26,"#ffc928",60),(50,3,"#ef3e55",15),(70,21,"#ff6fa3",-45),(6,80,"#4cd97b",30),(92,84,"#ffc928",-25),(80,92,"#4fb0ff",10),(16,93,"#ff6fa3",50)])
screens.append(("s-win", "Win: optional rewarded \"triple coins\", interstitial only after Continue (level 20+)", f'''<div class="scr win"><div class="rays"></div>{conf}
<div class="winbox"><div class="starsrow">{i("star","st s1")}{i("star","st s2")}{i("star","st s3")}</div>
<div class="panel wp"><div class="ribbon green">Level 45 complete!</div><div class="pbody">
<div class="reward">{i("coin","rc")}<b>+40</b></div>
<div class="prog"><span>{i("ticket","pi")}Pass</span><div class="bar"><i style="width:40%"></i></div><b>12/30</b></div>
<div class="prog"><span>{i("cards","pi")}Cards</span><div class="bar"><i style="width:80%;background:linear-gradient(#ff9cc2,#ff5a8a)"></i></div><b>4/5</b></div>
<div class="btn purple"><span class="adb">AD</span>{i("play","bti")} Triple it · {i("coin","bti")} 120</div>
<div class="btn green">Continue</div></div></div></div></div>'''))
# 5 SHOP
def pack(icon, amt, bonus, price, tag=""):
    return f'''<div class="pack">{f'<span class="ptag">{tag}</span>' if tag else ''}{i(icon,"pki")}<b>{amt}</b><small>{bonus}</small><div class="price">{price}</div></div>'''
screens.append(("s-shop", "Shop: Remove Ads bundle as the hero offer, coin packs, booster chest, free coins for an ad", f'''<div class="scr shopscr">
<div class="tophud spread"><div class="rbtn red">{i("x")}</div><div class="ttl">Shop</div>{chip("coin","1,240",False)}</div>
<div class="shopbody">
<div class="hero"><span class="ptag big">BEST VALUE</span><div class="heroart">{i("noads","ha1")}{i("pile","ha2")}{i("chest","ha3")}</div>
<div class="herotxt"><b>No Ads + Starter</b><small>No pop-up or banner ads · 2,500 coins · 3 of every booster</small></div><div class="price wide"><s>$12.99</s> $6.99</div></div>
<div class="packs">{pack("coin","1,000","","$1.99")}{pack("pile","5,500","+10%","$9.99","POPULAR")}{pack("pile","12,000","+20%","$19.99")}</div>
<div class="row2"><div class="rowc">{i("noads","rci")}<b>Remove Ads</b><div class="price">$4.99</div></div><div class="rowc">{i("chest","rci")}<b>Boosters ×5</b><div class="price">$4.99</div></div></div>
<div class="freec">{i("coin","rci")}<b>Free 50 coins</b><div class="price ad"><span class="adb">AD</span>Watch</div></div>
</div></div>'''))
# 6 PASS
def prow(lv, free, prem, state=""):
    fi, ft = free; pi_, pt = prem
    got = f'<span class="got">{i("check")}</span>' if state == "done" else ""
    return f'''<div class="prow {state}"><div class="rw free">{i(fi,"rwi")}<b>{ft}</b>{got}</div><div class="lvn"><b>{lv}</b></div><div class="rw prem">{i(pi_,"rwi")}<b>{pt}</b><span class="lkb">{i("lock")}</span></div></div>'''
screens.append(("s-pass", "Season pass (30 days): free track for everyone, Gold track paid", f'''<div class="scr passscr">
<div class="tophud spread"><div class="rbtn red">{i("x")}</div><div class="ttl">Pantry Pass</div><div class="chip"><b>18d</b></div></div>
<div class="passhead"><span>FREE</span><span class="gold">GOLD</span></div>
<div class="track"><div class="spine"><i></i></div>
{prow(10,("coin","100"),("pile","400"),"done")}{prow(11,("bulb","×1"),("heart","2h"),"done")}{prow(12,("shuffle","×1"),("chest","Chest"),"cur")}{prow(13,("coin","150"),("magnet","×3"))}{prow(14,("freeze","×1"),("skin","Skin"))}{prow(15,("cards","Pack"),("pile","1,000"))}
</div>
<div class="passcta"><div class="btn gold">Unlock Gold · $7.99</div><small>Earn {i("ticket","tiny")} tickets from every level</small></div></div>'''))

strip = '<div class="strip" aria-label="Game screen mockups">\n' + defs + '\n' + '\n'.join(
    f'<figure class="shot"><div class="phone" id="{sid}">{body}</div><figcaption>{cap}</figcaption></figure>'
    for sid, cap, body in screens) + '\n  </div>'

css = open(f'{S}/phone2.css').read()
h = open(P).read()
h = re.sub(r'/\* ---------- phone mockups.*?</style>', lambda m: css + '\n</style>', h, flags=re.S)
h = re.sub(r'<div class="strip".*?\n  </div>\n\n  <h2>1\.', lambda m: strip + '\n\n  <h2>1.', h, flags=re.S)

# plan text updates (idempotent)
if 'Chained slot' not in h:
    h = h.replace('<li>Lv 20 · Locked shelf: opens after N matches.</li>',
                  '<li>Lv 20 · Chained slot: opens after N matches, or right away with one rewarded ad.</li>')
    h = h.replace('<td>Continue (+30s), triple win coins, free daily coins, refill 1 life, free booster</td>',
                  '<td>Continue (+30s), triple win coins, unlock a chained slot, free daily coins, refill 1 life, free booster</td>')
if 'Art direction' not in h:
    h = h.replace('<h3 style="margin-top:16px">Difficulty curve</h3>',
      '<h3 style="margin-top:16px">Art direction</h3>\n  <p>Soft peach background, light wooden cabinet, and glossy 3D-style goods with no outlines. Colour comes from the products, not the UI. Every brand on the packaging is made up (FIZZO, ZESTA, JUICY, CRUNCH): never real brands. Goods mix groceries, fast food and toys so each level feels varied. Mascot: Pip, a shopping-bag shopkeeper, used on the loading screen, app icon and ads.</p>\n  <h3 style="margin-top:16px">Difficulty curve</h3>')
open(P, 'w').write(h)
print("ok", len(h))
