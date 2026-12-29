#!/usr/bin/env python3
"""从 YGOPRODeck（Duel Links / Master Duel 卡表）+ ygocdb（中文官方卡名与效果）生成卡池 src/cardpool.js。

用法：python3 tools/build_pool.py [数量，默认 5000]
数据缓存：tools/cache/{dl.json, md.json, cdb.json}（不入库，缺失时自动下载）

效果实现方式：解析英文官方效果文本（句式比中文规整），匹配到的句式转成引擎的效果模板（fx），
匹配不到的部分只显示中文原文、不在对局里生效。每张卡记录 impl = full / partial / none。
"""
import json, os, re, sys, io, zipfile, urllib.request, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', 'cache')
os.makedirs(CACHE, exist_ok=True)
N_TARGET = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 5000

def fetch(name, url, unzip=False):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print('下载', url)
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ygo-5ds-speed-duel'}), timeout=180).read()
        if unzip:
            raw = zipfile.ZipFile(io.BytesIO(raw)).read('cards.json')
        open(path, 'wb').write(raw)
    return json.load(open(path))

dl = fetch('dl.json', 'https://db.ygoprodeck.com/api/v7/cardinfo.php?format=duel%20links')['data']
md = fetch('md.json', 'https://db.ygoprodeck.com/api/v7/cardinfo.php?format=master%20duel')['data']
_cdb_raw = fetch('cdb.json', 'https://ygocdb.com/api/v0/cards.zip', unzip=True).values()
cdb = {v['id']: v for v in _cdb_raw}
cdb_en = {v.get('en_name'): v for v in _cdb_raw if v.get('en_name')}

# 已手工实现的卡：按英文名对应，避免重复，并给它们配上卡图
CUSTOM_EN = {
    'junk_synchron': 'Junk Synchron', 'debris_dragon': 'Debris Dragon', 'tuningware': 'Tuningware', 'speed_warrior': 'Speed Warrior',
    'quillbolt': 'Quillbolt Hedgehog', 'sonic_chick': 'Sonic Chick', 'max_warrior': 'Max Warrior', 'tuning': 'Tuning',
    'double_summon': 'Double Summon', 'monster_reborn': 'Monster Reborn', 'scrap_iron': 'Scrap-Iron Scarecrow', 'defense_draw': 'Defense Draw',
    'magical_android': 'Magical Android', 'junk_warrior': 'Junk Warrior', 'turbo_warrior': 'Turbo Warrior', 'nitro_warrior': 'Nitro Warrior',
    'stardust': 'Stardust Dragon', 'dark_resonator': 'Dark Resonator', 'chain_resonator': 'Chain Resonator', 'mad_archfiend': 'Mad Archfiend',
    'vice_dragon': 'Vice Dragon', 'medium_golem': 'Medium Piece Golem', 'big_piece_golem': 'Big Piece Golem', 'fissure': 'Fissure',
    'rush_recklessly': 'Rush Recklessly', 'sakuretsu': 'Sakuretsu Armor', 'mirror_force': 'Mirror Force', 'catastor': 'Ally of Justice Catastor',
    'goyo': 'Goyo Guardian', 'exploder': 'Exploder Dragonwing', 'red_dragon': 'Red Dragon Archfiend', 'quickdraw': 'Quickdraw Synchron',
    'nitro_synchron': 'Nitro Synchron', 'shield_warrior': 'Shield Warrior', 'mst': 'Mystical Space Typhoon', 'starlight_road': 'Starlight Road',
    'junk_gardna': 'Junk Gardna', 'junk_archer': 'Junk Archer', 'red_resonator': 'Red Resonator', 'flare_resonator': 'Flare Resonator',
    'battle_fader': 'Battle Fader', 'red_sprinter': 'Red Sprinter', 'threatening_roar': 'Threatening Roar', 'mist_wurm': 'Mist Wurm',
    'thought_ruler': 'Thought Ruler Archfiend', 'infernity_archfiend': 'Infernity Archfiend', 'infernity_necromancer': 'Infernity Necromancer',
    'infernity_beast': 'Infernity Beast', 'infernity_destroyer': 'Infernity Destroyer', 'infernity_mirage': 'Infernity Mirage',
    'infernity_guardian': 'Infernity Guardian', 'infernity_dwarf': 'Infernity Dwarf', 'infernity_avenger': 'Infernity Avenger',
    'ccapac_apu': 'Earthbound Immortal Ccapac Apu', 'into_the_void': 'Into the Void', 'infernity_launcher': 'Infernity Launcher',
    'infernity_barrier': 'Infernity Barrier', 'infernity_break': 'Infernity Break', 'infernity_doom': 'Infernity Doom Dragon',
    'hundred_eyes': 'Hundred Eyes Dragon', 'brionac': 'Brionac, Dragon of the Ice Barrier',
}

allc = {d['id']: d for d in md}
allc.update({d['id']: d for d in dl})
dl_ids = {d['id'] for d in dl}
by_en = {d['name']: d for d in allc.values()}
custom_pid = {}
for cid, en in CUSTOM_EN.items():
    d = by_en.get(en)
    if d: custom_pid[cid] = d['id']
custom_pids = set(custom_pid.values())

NUM = {'1': 1, 'one': 1, 'a': 1, 'an': 1, '2': 2, 'two': 2, '3': 3, 'three': 3}
def num(s): return NUM.get(s.lower(), int(s) if s.isdigit() else 1)

RACES = {'Warrior': '战士', 'Spellcaster': '魔法师', 'Fairy': '天使', 'Fiend': '恶魔', 'Zombie': '不死', 'Machine': '机械', 'Aqua': '水',
         'Pyro': '炎', 'Rock': '岩石', 'Winged Beast': '鸟兽', 'Plant': '植物', 'Insect': '昆虫', 'Thunder': '雷', 'Dragon': '龙',
         'Beast': '兽', 'Beast-Warrior': '兽战士', 'Dinosaur': '恐龙', 'Fish': '鱼', 'Sea Serpent': '海龙', 'Reptile': '爬虫类',
         'Psychic': '念动力', 'Divine-Beast': '幻神兽', 'Wyrm': '幻龙', 'Cyberse': '电子界', 'Illusion': '幻想魔'}
ATTRS = {'DARK': '暗', 'LIGHT': '光', 'EARTH': '地', 'WATER': '水', 'FIRE': '火', 'WIND': '风', 'DIVINE': '神'}
CN_ATTR = {'炎': '火'}

# 排除：需要本作没有的召唤方式 / 区域 / 机制
BAD = re.compile(r'Fusion|Ritual|\bXyz\b|\bLink\b|Pendulum|Extra Monster Zone|Polymerization|\bSpirit monster|Gemini|\bUnion\b|\bToon\b|\bcounters?\b|'
                 r'Chain Link|\bSkill\b|Speed Spell|Deck Master|Rush Duel|\btokens?\b|\bcoin\b|\bdice\b|\bdie\b|six-sided', re.I)
ALLOW = {'Black-Winged Dragon', 'Blackwing Armor Master'}

def filt_from(txt):
    """把『1 Level 4 or lower DARK Warrior monster』之类的描述解析成过滤条件"""
    f = {}
    m = re.search(r'Level (\d+) or lower', txt); f['lvMax'] = int(m.group(1)) if m else None
    m = re.search(r'Level (\d+) or higher', txt); f['lvMin'] = int(m.group(1)) if m else None
    m = re.search(r'Level (\d+) (?!or )', txt)
    if m and f['lvMax'] is None and f['lvMin'] is None: f['lvMax'] = f['lvMin'] = int(m.group(1))
    m = re.search(r'(\d+) or less ATK', txt); f['atkMax'] = int(m.group(1)) if m else None
    m = re.search(r'(\d+) or less DEF', txt); f['defMax'] = int(m.group(1)) if m else None
    for en, cn in ATTRS.items():
        if re.search(r'\b' + en + r'\b', txt): f['attr'] = cn
    for en, cn in sorted(RACES.items(), key=lambda x: -len(x[0])):
        if re.search(r'\b' + re.escape(en) + r'(-Type)? (monster|Tuner|Normal)', txt): f['race'] = cn; break
    m = re.search(r'"([^"]+)"', txt)
    if m: f['arch'] = m.group(1)
    if re.search(r'\bTuner\b', txt): f['tuner'] = True
    if re.search(r'Normal Monster', txt): f['normal'] = True
    if re.search(r'\bSpell\b', txt) and not re.search(r'monster', txt): f['kind'] = 'spell'
    elif re.search(r'\bTrap\b', txt) and not re.search(r'monster', txt): f['kind'] = 'trap'
    elif re.search(r'monster', txt, re.I): f['kind'] = 'monster'
    return {k: v for k, v in f.items() if v is not None}

def side_of(d):
    if re.search(r"in (your|your own) (GY|Graveyard)", d): return 'gy'
    if re.search(r"in either (GY|Graveyard|player's (GY|Graveyard))|in (a|any) (GY|Graveyard)", d): return 'gyany'
    if re.search(r"your opponent controls|on your opponent's side|your opponent's field", d): return 'opp'
    if re.search(r"you control|on your side", d): return 'me'
    if re.search(r"on the field", d): return 'field'
    return None

def parse_target(S):
    out = []
    for m in re.finditer(r"[Tt]arget (?:1|one|up to (\d)|(\d)) ([^;]{1,140}?);\s*([^.]*)", S):
        n = int(m.group(1) or m.group(2) or 1)
        d, v = m.group(3), m.group(4)
        loc = side_of(d)
        if not loc or 'banished' in d: continue
        if re.search(r"(less|more|lower|higher) than (or equal to )?(this card|the|that|its)|with (the )?(same|different)|except", d): continue
        what = 'mon' if re.search(r'monster', d, re.I) else 'st' if re.search(r'Spell|Trap', d) else 'card'
        f = filt_from(d)
        vl = v.lower()
        if re.match(r'(you can )?destroy (it|that target|them|those targets|that card|that monster)', vl) and loc in ('opp', 'field'):
            f2 = {k: v for k, v in f.items() if k in ('race', 'attr', 'lvMax', 'lvMin', 'atkMax', 'defMax', 'arch', 'tuner', 'normal')}
            out.append({'a': 'destroy', 'what': what, 'n': n, 'side': 'opp' if loc == 'opp' else 'any', 'faceUp': 'face-up' in d,
                        'faceDown': bool(re.search(r'face-down|\bSet\b', d)), 'pos': 'def' if 'Defense Position' in d else 'atk' if 'Attack Position' in d else None, 'f': f2})
        elif re.match(r'(you can )?special summon (it|that target|them|those targets|that monster)', vl) and loc in ('gy', 'gyany'):
            out.append({'a': 'revive', 'f': f, 'any': loc == 'gyany', 'def': 'defense position' in vl})
        elif re.match(r'(you can )?(add|return) (it|that target|them|those targets|that card|that monster) to (your|the|its owner\'s) hand', vl):
            if loc == 'gy': out.append({'a': 'salvage', 'f': f})
            elif loc in ('opp', 'field'): out.append({'a': 'bounce', 'what': what})
        elif re.match(r'(you can )?banish (it|that target|them|those targets|that card|that monster)\.?$', vl) and loc in ('opp', 'field'):
            out.append({'a': 'banish', 'what': what, 'side': 'opp'})
        elif re.search(r'change (it|that target|its|that target\'s|their|those targets\') (to face-down defense position)', vl) and loc in ('opp', 'field'):
            out.append({'a': 'faceDown'})
        elif re.search(r'change (its|that target\'s|their|those targets\') battle positions?|change (it|that target) to (face-up )?(defense|attack) position', vl) and loc in ('opp', 'field'):
            out.append({'a': 'flipPos', 'all': False})
        elif re.search(r'(it|that target|that monster) gains (\d+) atk', vl):
            out.append({'a': 'pump', 'n': int(re.search(r'gains (\d+) atk', vl).group(1)), 'side': 'me' if loc == 'me' else 'any'})
        elif re.search(r'(it|that target|that monster) loses (\d+) atk', vl) and loc in ('opp', 'field'):
            out.append({'a': 'weaken', 'n': int(re.search(r'loses (\d+) atk', vl).group(1))})
        elif re.search(r'(its|that target\'s) atk (becomes half|is halved)|halve (its|that target\'s) atk', vl) and loc in ('opp', 'field'):
            out.append({'a': 'halve'})
        elif re.match(r"(you can )?negate (its|that target's|that face-up monster's|their|the effects of that (face-up )?monster)( effects)?", vl) and loc in ('opp', 'field') and what == 'mon':
            out.append({'a': 'negateMon'})
        elif re.match(r'(you can )?take control of (it|that target)', vl) and loc in ('opp', 'field'):
            out.append({'a': 'steal'})
    return out

def cond_from(pre):
    """冒号前的条件 → 引擎可判断的条件；认不出就返回 None（这句效果不实现）"""
    p = re.sub(r'\(Quick Effect\)', '', pre or '').strip().rstrip(',').strip()
    if not p: return {'conds': [], 'where': None}
    parts = [x.strip() for x in re.split(r',\s*(?:and\s*)?|\s+and\s+(?=you |your |this )|\s+while\s+', p) if x.strip()]
    conds, where = [], None
    for x in parts:
        x = re.sub(r'^(and|also)\s+', '', x)
        if re.fullmatch(r"(Once per turn|During your Main Phase|During the Main Phase|During either player's turn|During either player's Main Phase|During your opponent's turn|During your opponent's Main Phase|During your opponent's Main Phase or Battle Phase|During the Battle Phase|During your turn|Once per Chain|during either player's turn|during your opponent's turn)", x): continue
        m = re.fullmatch(r'If this card is in your (hand|GY|Graveyard)( or (GY|Graveyard))?', x)
        if m: where = 'both' if m.group(2) else ('hand' if m.group(1) == 'hand' else 'gy'); continue
        if re.fullmatch(r'(If )?you control no monsters( in your Main Monster Zone)?', x): conds.append({'c': 'empty'}); continue
        if re.fullmatch(r'(If )?you control no cards', x): conds.append({'c': 'noCards'}); continue
        if re.fullmatch(r'If (your opponent|only your opponent) controls a monster', x): conds.append({'c': 'oppHas'}); continue
        if re.fullmatch(r'If your opponent controls more monsters than you( do)?', x): conds.append({'c': 'oppMore'}); continue
        if re.fullmatch(r"If your LP are lower than your opponent's", x): conds.append({'c': 'lpLow'}); continue
        if re.fullmatch(r'If you have no cards in your hand', x): conds.append({'c': 'noHand'}); continue
        m = re.fullmatch(r'(?:Activate only )?(?:If|if|while|While) you control (?:a |an )?(?:face-up )?"([^"]+)"', x)
        if m: conds.append({'c': 'have', 'f': {'arch': m.group(1)}}); continue
        m = re.fullmatch(r'If you control an? (face-up )?(.+?)( monster| Tuner| card)s?( other than "[^"]+")?', x)
        if m and not re.search(r'Synchro|Xyz|Link|Fusion|Ritual|Pendulum|Field', m.group(2)):
            f = filt_from(m.group(2) + m.group(3)); f.pop('kind', None)
            if m.group(3) == ' Tuner': f['tuner'] = True
            conds.append({'c': 'have', 'f': f}); continue
        return None
    return {'conds': conds, 'where': where}

def parse_cost(body):
    b = body.split(';')[0] if ';' in body else ''
    if not b: return None
    if re.search(r'[Pp]ay (\d+) LP', b): return {'lp': int(re.search(r'[Pp]ay (\d+) LP', b).group(1))}
    if re.search(r'discard this card|send this card from your hand to the (GY|Graveyard)', b, re.I): return {'discardSelf': True}
    if re.search(r'discard (1|one) card|send (1|one) card from your hand to the (GY|Graveyard)', b, re.I): return {'discard': 1}
    if re.search(r'Tribute this card(?! and)', b): return {'tributeSelf': True}
    if re.search(r'Tribute this card and', b): return 'unknown'
    if re.search(r'Tribute (1|one) (other )?monster', b): return {'tribute1': True}
    if re.search(r'banish this card from your (GY|Graveyard)', b, re.I): return {'banishSelf': True}
    if re.search(r'send this (face-up )?card (on the field )?to the (GY|Graveyard)', b, re.I): return {'sendSelf': True}
    m = re.search(r'banish (1|one) (other )?(.{0,60}?) from your (GY|Graveyard)', b, re.I)
    if m: return {'banishGY': filt_from(m.group(3))}
    m = re.search(r'discard (1|one) (other )?(.{0,60}?)(monster|card|Spell|Trap)', b, re.I)
    if m: f = filt_from(m.group(3) + m.group(4)); return {'discard': 1, 'f': f}
    m = re.search(r'send (1|one) (other )?(.{0,60}?)(monster|card) from your hand to the (GY|Graveyard)', b, re.I)
    if m: return {'discard': 1, 'f': filt_from(m.group(3) + m.group(4))}
    m = re.search(r'Tribute (1|one) (.{0,60}?)monster', b)
    if m: return {'tribute1': True, 'f': filt_from(m.group(2) + 'monster')}
    rest = re.sub(r'(?:,\s*)?(then )?target .*', '', b, flags=re.I).strip(' ,')
    rest = re.sub(r'^(You can|you can|Once per turn,?|During your Main Phase,?)\s*', '', rest).strip(' ,')
    if not rest: return None
    if re.search(r'discard|tribute|banish|send|pay|reveal|shuffle|return|detach|remove|place|declare|excavate|take \d+ damage', rest, re.I): return 'unknown'
    return None

def parse_actions(s):
    """一个效果句里的动作。返回 [action]"""
    acts = []
    S = s
    m = re.search(r'\bdraw (\d|one|two|three|1|2) cards?', S, re.I)
    md = re.search(r'[Dd]raw (\d|one|two|three) cards?, then discard (\d|one|two) cards?\.', S)
    if md: acts += [{'a': 'draw', 'n': num(md.group(1))}, {'a': 'selfDiscard', 'n': num(md.group(2))}]; m = None
    if m and re.search(r'draw (\d|one|two|three) cards?(, | and )(if|skip|then (banish|discard|send|place|shuffle|return))|draw (\d|one|two|three) cards? for every', S, re.I): m = None
    if m and not re.search(r"(opponent|they|their|each player|both players)[^.;]{0,60}\bdraws? (\d|one|two|three)", S[:m.end()], re.I):
        acts.append({'a': 'draw', 'n': num(m.group(1))})
    m = re.search(r'inflict (\d+) damage to your opponent(?! for each)', S, re.I)
    if m: acts.append({'a': 'burn', 'n': int(m.group(1))})
    m = re.search(r'\byou gain (\d+) (LP|Life Points)', S, re.I) or re.search(r'^(?:\w+: )?Gain (\d+) (LP|Life Points)', S) or re.search(r'Increase your Life Points by (\d+)( points)?', S)
    if m: acts.append({'a': 'heal', 'n': int(m.group(1))})
    if re.search(r'destroy all monsters your opponent controls', S, re.I): acts.append({'a': 'destroyAll', 'who': 'opp', 'what': 'mon'})
    elif re.search(r'destroy all (face-up )?Attack Position monsters your opponent controls', S, re.I): acts.append({'a': 'destroyAll', 'who': 'opp', 'what': 'atk'})
    elif re.search(r'destroy all monsters on the field', S, re.I): acts.append({'a': 'destroyAll', 'who': 'all', 'what': 'mon'})
    elif re.search(r'destroy all (other )?cards on the field', S, re.I): acts.append({'a': 'destroyAll', 'who': 'all', 'what': 'card'})
    elif re.search(r'destroy all Spells? (and|&) Traps?( Cards)? your opponent controls|destroy all Spell and Trap Cards your opponent controls', S, re.I):
        acts.append({'a': 'destroyAll', 'who': 'opp', 'what': 'st'})
    elif re.search(r'destroy all (face-down )?Spells? (and|&) Traps?( Cards)? on the field', S, re.I): acts.append({'a': 'destroyAll', 'who': 'all', 'what': 'st'})
    elif re.search(r'(target|destroy) (1|one|up to (\d)) (Spell/Trap|Spell or Trap|Spell/Trap Card|card)s?( Card)? (on the field|your opponent controls)', S, re.I) and re.search(r'\bdestroy\b', S, re.I):
        m = re.search(r'up to (\d)', S)
        tgt = 'card' if re.search(r'\b(1|one|up to \d) cards?\b', S) else 'st'
        acts.append({'a': 'destroy', 'what': tgt, 'n': int(m.group(1)) if m else 1, 'side': 'opp' if 'opponent controls' in S else 'any'})
    elif re.search(r'(target|destroy) (1|one|up to (\d)) (face-up |Defense Position |Attack Position |face-down )?monsters? (your opponent controls|on the field)', S, re.I) and re.search(r'\bdestroy\b', S, re.I):
        m = re.search(r'up to (\d)', S)
        acts.append({'a': 'destroy', 'what': 'mon', 'n': int(m.group(1)) if m else 1, 'side': 'opp' if 'opponent controls' in S else 'any',
                     'faceUp': bool(re.search(r'face-up', S)), 'pos': 'def' if re.search(r'Defense Position monster', S) else 'atk' if re.search(r'Attack Position monster', S) else None})
    # 优先识别可从多个区域中选一只的句式。记录起点，让下面的单区域模板只作兜底。
    # 同一句中若有两个独立的 Special Summon 指令，仍各自解析。
    summons = {}
    for m in re.finditer(r"Special Summon (?:1|one|up to \d) (?!copy)(.{1,110}?) from your (hand, Deck, (?:and/)?or (?:GY|Graveyard)|hand or Deck|Deck or hand|hand or (?:GY|Graveyard)|Deck or (?:GY|Graveyard)|hand and/or Deck|Deck|hand|GY|Graveyard)", S):
        d, loc = m.group(1), m.group(2)
        if 'this card' in d or re.search(r'Extra Deck|banish', d): continue
        locs = [k for k, w in (('hand', 'hand'), ('deck', 'Deck'), ('gy', 'GY'), ('gy', 'Graveyard')) if w in loc]
        f = filt_from(d + (' monster' if 'monster' not in d else '')); f['kind'] = 'monster'
        summons[m.start()] = {'a': 'ssFrom', 'locs': sorted(set(locs)), 'f': f, 'def': 'Defense Position' in S[m.end():m.end() + 40]}
    m = re.search(r'Special Summon (1|one) (.{0,80}?)monster (from|in) (your|either player\'s|either) (GY|Graveyard)', S, re.I) \
        or re.search(r'target (1|one) (.{0,80}?)monster in (your|either) (GY|Graveyard|player\'s Graveyard)(;| and) Special Summon', S, re.I)
    if m and m.start() not in summons and 'this card' not in S[:S.find('Special Summon')]:
        acts.append({'a': 'revive', 'f': filt_from(m.group(2)), 'any': 'either' in m.group(0)})
    m = re.search(r'Special Summon (1|one) (.{0,90}?)monsters?( with [^;.]{0,40}?)? from your Deck', S, re.I)
    if m and m.start() not in summons: acts.append({'a': 'deckSS', 'f': filt_from(m.group(2) + ' monster' + (m.group(3) or '')), 'def': 'Defense Position' in S})
    m = re.search(r'Special Summon (1|one) (.{0,80}?)monsters? from your hand', S, re.I)
    if m and m.start() not in summons and 'this card' not in m.group(2): acts.append({'a': 'handSS', 'f': filt_from(m.group(2) + ' monster')})
    m = re.search(r'send (1|one) (.{0,80}?) from your Deck to the (GY|Graveyard)', S, re.I)
    if m: acts.append({'a': 'mill', 'f': filt_from(m.group(2))})
    m = re.search(r'this card gains (\d+) ATK', S, re.I)
    if m and 'for each' not in S: acts.append({'a': 'selfPump', 'n': int(m.group(1)), 'temp': bool(re.search(r'until the end of (this|the) turn|until the End Phase', S))})
    m = re.search(r'all monsters your opponent controls lose (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'weakenAll', 'n': int(m.group(1))})
    m = re.search(r'all monsters you control gain (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'pumpAll', 'n': int(m.group(1))})
    if re.search(r'your opponent discards (1|one) card', S, re.I): acts.append({'a': 'oppDiscard'})
    m = re.search(r'[Aa]dd (1|one) (.{0,90}?) from your Deck to your hand', S)
    if m and 'Graveyard' not in m.group(2): acts.append({'a': 'search', 'f': filt_from(m.group(2))})
    m = re.search(r'add (1|one) (.{0,80}?) from your (GY|Graveyard) to your hand', S, re.I)
    if m: acts.append({'a': 'salvage', 'f': filt_from(m.group(2))})
    if re.search(r'target 1 (face-up )?monster your opponent controls; return (it|that target) to the hand', S, re.I) or \
       re.search(r'return (1|one) monster your opponent controls to the hand', S, re.I):
        acts.append({'a': 'bounce'})
    m = re.search(r'target 1 face-up monster (you control|on the field)[;,] (it|that target) gains (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'pump', 'n': int(m.group(3)), 'side': 'me' if 'you control' in m.group(1) else 'any'})
    m = re.search(r'target 1 face-up monster (your opponent controls|on the field)[;,] (it|that target) loses (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'weaken', 'n': int(m.group(3))})
    if re.search(r'change that target to face-down Defense Position', S): acts.append({'a': 'faceDown'})
    if re.search(r'Destroy the 1 face-up monster your opponent controls that has the highest (DEF|ATK)', S): acts.append({'a': 'destroy', 'what': 'mon', 'n': 1, 'side': 'opp', 'faceUp': True})
    m = re.search(r'change (1|that|the|all) .*?(battle position|to (face-up )?Defense Position)', S, re.I)
    if m and 'opponent' in S and not acts:
        acts.append({'a': 'flipPos', 'all': m.group(1).lower() == 'all'})
    acts = parse_target(S) + acts
    acts.extend(summons.values())
    m = re.search(r"[Aa]dd (?:1|one) (.{1,100}?) from your (Deck or (?:GY|Graveyard)|(?:GY|Graveyard) or Deck) to your hand", S)
    if m: acts.append({'a': 'search', 'f': filt_from(m.group(1)), 'gy': True})
    m = re.search(r'Special Summon this card(?! to your opponent)( from (your )?(hand|GY|Graveyard|hand or (GY|Graveyard)))?( in (face-up )?Defense Position)?', S)
    if m and not re.search(r'Special Summon this card \(from your hand\)|you can Special Summon this card \(from', S):
        loc = m.group(3) or ''
        acts.append({'a': 'selfSS', 'loc': 'both' if ' or ' in loc else 'hand' if loc == 'hand' else 'gy' if loc else '', 'def': bool(m.group(5)),
                     'banishLeave': 'banish it when it leaves the field' in S})
    m = re.search(r'[Ss]end the top (\d+) cards? of your Deck to the (GY|Graveyard)', S)
    if m: acts.append({'a': 'millTop', 'n': int(m.group(1))})
    if re.search(r'Each player takes (\d+) damage', S):
        n = int(re.search(r'Each player takes (\d+) damage', S).group(1)); acts += [{'a': 'burn', 'n': n}, {'a': 'selfBurn', 'n': n}]
    else:
        m = re.search(r'(?:^|; |, |\. |then )(?:you )?[Tt]ake (\d+) damage', S)
        if m: acts.append({'a': 'selfBurn', 'n': int(m.group(1))})
    if not any(a['a'] == 'heal' for a in acts):
        m = re.search(r"(?<!opponent )(?<!player )\b[Gg]ain (\d+) (LP|Life Points)", S)
        if m and 'your opponent gains' not in S: acts.append({'a': 'heal', 'n': int(m.group(1))})
    if re.search(r'change this card to face-down Defense Position', S, re.I): acts.append({'a': 'selfFaceDown'})
    m = re.search(r"(increase|reduce) this card's Level by (\d+)", S, re.I)
    if m: acts.append({'a': 'selfLevel', 'n': int(m.group(2)) * (1 if m.group(1).lower() == 'increase' else -1)})
    m = re.search(r"make this card(?:'s Level)? (?:become )?Level (\d+)", S)
    if m: acts.append({'a': 'selfLevelSet', 'n': int(m.group(1))})
    if re.search(r'(this card|it) is treated as a Tuner (this turn|until the end of this turn)|treat (it|this card) as a Tuner', S) and 'target' not in S.split(';')[0].lower():
        acts.append({'a': 'selfTuner'})
    if re.search(r'add this card (from (your|the) (GY|Graveyard) )?to your hand', S, re.I): acts.append({'a': 'selfSalvage'})
    m = re.search(r'(?:^|; )[Tt]his card gains (\d+) ATK', S)
    if m and not any(a['a'] == 'selfPump' for a in acts) and 'for each' not in S:
        acts.append({'a': 'selfPump', 'n': int(m.group(1)), 'temp': 'until the end' in S or 'End Phase' in S})
    # 去重
    seen, out = set(), []
    for a in acts:
        k = a['a'] + str(a.get('what', '')) + str(a.get('locs', ''))
        if k in seen: continue
        seen.add(k); out.append(a)
    return out

def parse_negate(s):
    """「…发动时：…无效那个发动（并破坏）」 → {'t':'negate', ...}；不认识返回 None"""
    if ':' not in s: return None
    pre, body = s.split(':', 1)
    if not re.search(r'[Nn]egate (the|that|its) (Spell/Trap |Spell |Trap )?(Summon or )?activation', body): return None
    pre = re.sub(r'^When a monster\(s\) would be Summoned, OR ', 'When ', pre)
    if re.search(r'that could|that would|that includes|in response', pre): return None
    if re.search(r'Summon|targets? (this card|a card you control|a monster you control)|that would|in response|your (Main|Battle) Phase|Chain Link', pre): return None
    if not re.search(r'activat', pre): return None
    kinds = []
    if re.search(r'Spell', pre): kinds.append('spell')
    if re.search(r'Trap', pre): kinds.append('trap')
    if re.search(r'monster effect|monster activates its effect|Effect Monster|monster\'s effect', pre): kinds.append('monster')
    if re.search(r'card or effect|a card or effect', pre): kinds = ['spell', 'trap', 'monster']
    if not kinds: return None
    if re.search(r"your opponent|opponent's", pre) is None and re.search(r'is activated', pre) is None: return None
    cost = parse_cost(body)
    if ';' in body and re.search(r'[Pp]ay half your LP', body.split(';')[0]): cost = {'halfLP': True}
    if ';' in body and re.search(r'[Ss]end (1|one) Spell Card from your hand', body.split(';')[0]): cost = {'discard': 1, 'f': {'kind': 'spell'}}
    if cost == 'unknown': return None
    m = re.search(r'Your opponent draws (1|one) card', body)
    if cost is None and ';' in body:
        b0 = body.split(';')[0]
        if re.search(r'discard this card|send this card from your hand', b0, re.I): cost = {'discardSelf': True}
    if m: cost = dict(cost or {}, oppDraw=1)
    return {'t': 'negate', 'kinds': kinds, 'destroy': bool(re.search(r'destroy (it|that card)', body)), 'cost': cost,
            'quick': True, 'hand': bool(cost and cost.get('discardSelf'))}

NEG_CN = {'spell': '魔法', 'trap': '陷阱', 'monster': '怪兽效果'}

def parse_monster(d, desc):
    fx = []; notes = []
    m = re.search(r'[^.]*inflict piercing (battle )?damage[^.]*', desc, re.I)
    if m and not re.search(r'this way|by this effect|equipped|while|if you control|gains? ', m.group(0), re.I): fx.append({'t': 'pierce'}); notes.append('贯通')
    if re.search(r'(^|\. |\n)This card can attack (your opponent )?directly\.', desc): fx.append({'t': 'direct'}); notes.append('可直接攻击')
    if re.search(r'(^|\. |\n)(This card )?[Cc]annot be destroyed by battle( or card effects)?\.', desc) and 'once per turn' not in desc.lower():
        fx.append({'t': 'noBattleDestroy'}); notes.append('不会被战斗破坏')
    if re.search(r'Cannot be destroyed by (battle or card effects|card effects)', desc): fx.append({'t': 'effImmune'}); notes.append('不会被效果破坏')
    if re.search(r'Cannot be destroyed by battle or card effects', desc) and not any(f['t'] == 'noBattleDestroy' for f in fx): fx.append({'t': 'noBattleDestroy'})
    if re.search(r'Once per turn, this card cannot be destroyed by battle', desc): fx.append({'t': 'battleShield1'}); notes.append('每回合 1 次不被战斗破坏')
    if re.search(r'You take no battle damage from attacks involving this card|battle damage you take from battles involving this card becomes 0', desc, re.I):
        fx.append({'t': 'noDmg'}); notes.append('这张卡的战斗不受伤害')
    if re.search(r'If you control no monsters, you can Normal Summon this card without Tributing', desc): fx.append({'t': 'noTrib', 'cond': 'empty'}); notes.append('自己场上没有怪兽时免解放召唤')
    if re.search(r'If your opponent controls a monster and you control no monsters, you can Normal Summon(/Set)? this card without Tributing', desc):
        fx.append({'t': 'noTrib', 'cond': 'oppOnly'}); notes.append('对方有怪兽而自己没有时免解放召唤')
    m = re.search(r'You can Normal Summon this card without Tributing, but its original ATK becomes (\d+)', desc)
    if m: fx.append({'t': 'noTrib', 'cond': 'any', 'atk': int(m.group(1))}); notes.append(f'可免解放召唤（攻击力变 {m.group(1)}）')
    if re.search(r'If this card attacks, it is changed to Defense Position at the end of the (Battle Phase|Damage Step)', desc): fx.append({'t': 'defAfter'}); notes.append('攻击后变守备')
    if re.search(r'Your opponent cannot target this card for attacks|cannot be targeted for attacks', desc): fx.append({'t': 'noTarget'}); notes.append('不能被选为攻击对象')
    if re.search(r'Neither player can target this card with card effects|cannot target this card with card effects', desc): fx.append({'t': 'untarget'}); notes.append('不能被效果对象')
    if re.search(r'(^|\. |\n)This card can (make a second attack during each Battle Phase|attack twice during each Battle Phase)\.', desc): fx.append({'t': 'twice'}); notes.append('可攻击 2 次')
    m = re.search(r'If (you control no monsters|your opponent controls a monster and you control no monsters|only your opponent controls a monster)[^.]*?, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'empty' if m.group(1).startswith('you control') else 'oppOnly'}); notes.append('条件满足时手牌特召')
    m = re.search(r'If you control an? "([^"]+)" monster(?: other than "[^"]+")?, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'arch', 'arch': m.group(1)}); notes.append(f'有「{m.group(1)}」时手牌特召')
    m = re.search(r'If you control a Tuner, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'tuner'}); notes.append('有调整时手牌特召')
    if not any(f['t'] == 'handSS' for f in fx):
        m = re.search(r'(If [^.]{5,120}?), you can Special Summon this card \(from your hand\)', desc)
        c = cond_from(m.group(1)) if m else None
        if c and c['conds']:
            fx.append({'t': 'handSS', 'cond': 'conds', 'conds': c['conds']}); notes.append('条件满足时手牌特召')
    sentences = re.split(r'(?<=\.)\s+|\n', desc)
    once_all = bool(re.search(r'once per turn', desc, re.I))
    for s in sentences:
        s = s.strip().lstrip('●').strip()
        if not s or re.match(r'You can only (use|activate|Special Summon|control)', s): continue
        if ':' in s: pre, body = s.split(':', 1)
        elif re.match(r'(When|If) this card', s) and ', you can ' in s: pre, body = s.split(', you can ', 1); body = 'You can ' + body
        elif re.match(r'(When|If) this card', s) and re.search(r', (destroy|draw|inflict|add|Special Summon|target)', s):
            i = re.search(r', (destroy|draw|inflict|add|Special Summon|target)', s).start(); pre, body = s[:i], s[i + 2:]
        else: pre, body = '', s
        trig, where, conds = None, None, []
        ng = parse_negate(s)
        if ng:
            ng['once'] = once_all
            fx.append(ng); notes.append(('手牌' if ng['hand'] else '') + '无效对方' + '/'.join(NEG_CN[k] for k in ng['kinds']) + '的发动' + ('并破坏' if ng['destroy'] else ''))
            continue
        m = re.search(r"(When|If) (an|your) opponent's monster declares (a direct attack|an attack)|during damage calculation, if your opponent's monster attacks", pre, re.I)
        if m and re.search(r'(discard this card|Special Summon this card from your hand|send this card from your hand)', body, re.I):
            acts = []
            if re.search(r'Special Summon this card', body): acts.append({'a': 'selfSS', 'loc': 'hand', 'def': 'Defense Position' in body, 'banishLeave': False})
            if re.search(r'negate (the|that) attack', body, re.I): acts.append({'a': 'negateAtk'})
            if re.search(r'end the Battle Phase', body, re.I): acts.append({'a': 'endBattle'})
            if re.search(r'(you take no battle damage|battle damage .* becomes 0)', body, re.I): acts.append({'a': 'noDamage'})
            if re.search(r'destroy (the|that) attacking monster|destroy that monster', body, re.I): acts.append({'a': 'killAttacker'})
            m2 = re.search(r'(draw|Draw) (1|2) card', body)
            if m2: acts.append({'a': 'draw', 'n': int(m2.group(2))})
            if acts:
                fx.append({'t': 'handAttack', 'direct': 'direct' in m.group(0), 'acts': acts,
                           'cost': {'discardSelf': True} if re.search(r'discard this card|send this card from your hand', body, re.I) else None})
                notes.append('对方' + ('直接' if 'direct' in m.group(0) else '') + '攻击时从手牌发动：' + trap_cn(acts))
                continue
        if re.match(r'FLIP', s): trig = 'flip'
        elif re.search(r'(When|If) this card is sent to the (GY|Graveyard) as (a )?Synchro Material', pre): trig = 'synMat'
        elif re.search(r'(When|If) this card is (Normal or Special|Normal, Flip, or Special) Summoned|(When|If) this card is Summoned', pre): trig = 'summonAny'
        elif re.search(r'(When|If) this card is (Normal|Normal or Flip|Tribute) Summoned', pre): trig = 'summon'
        elif re.search(r'(When|If) this card is Synchro Summoned', pre): trig = 'synchro'
        elif re.search(r"(When|If) this card destroys (a|an opponent's|your opponent's|a monster|an opponent's monster) (monster )?by battle", pre): trig = 'battleKill'
        elif re.search(r'(When|If) this card is destroyed by battle', pre): trig = 'battleDied'
        elif re.search(r'(When|If) this card is (destroyed|sent( from the field)? to the (GY|Graveyard))', pre) and 'banish' not in pre: trig = 'died'
        elif re.search(r'(When|If) this card is Special Summoned', pre) and 'by the effect' not in pre: trig = 'ss'
        elif re.search(r'During (each of )?your (Standby|End) Phase', pre) and 'If this card is in' not in pre: trig = 'standby'
        elif re.search(r'(When|If) this card inflicts battle damage to your opponent', pre): trig = 'hit'
        elif re.search(r'\byou can\b', body, re.I) and not re.search(r'You can only', body):
            c = cond_from(pre)
            if c is None: continue
            trig, where, conds = 'ignite', c['where'], c['conds']
        if not trig: continue
        if 'reveal 1 monster in their hand to negate' in s: continue
        if trig not in ('ignite',) and re.search(r", and (you|your opponent) (control|have)|\bwhile you\b|, if you control|, and (it|this card) (is|was)", pre): continue
        if ':' not in s and re.search(r'by (sending|Tributing|banishing|returning|shuffling|discarding)', s): continue
        if ':' not in s and ';' not in s and re.search(r'you can (Tribute|discard|send|banish|pay|return|shuffle|reveal)', s, re.I): continue
        if trig == 'ignite' and ':' not in s and re.match(r'(If|While|When|During|Each|At)', s):
            c2 = cond_from(s.split(', you can')[0]) if ', you can' in s else None
            if not c2: continue
            conds = c2['conds']; where = where or c2['where']
        if re.search(r'[Tt]arget', body) and not parse_target(body) and not re.search(r'target(s)? (1|one|up to \d) (monster|card)s? (you control|your opponent controls|on the field|in (your|either) (GY|Graveyard))', body): continue
        acts = parse_actions(body if trig != 'flip' else s)
        if trig == 'battleKill' and re.search(r"inflict damage (to your opponent )?equal to (the|its|that monster's|the destroyed monster's) (original )?ATK", s, re.I):
            acts.append({'a': 'burnKilled'})
        if not acts: continue
        if any(a['a'] == 'selfSS' and not a['loc'] for a in acts):
            for a in acts:
                if a['a'] == 'selfSS' and not a['loc']: a['loc'] = where or ('gy' if trig in ('died', 'battleDied', 'synMat', 'standby') else 'hand')
        cost0 = parse_cost(body)
        if trig == 'ignite' and where is None and isinstance(cost0, dict) and cost0.get('discardSelf'): where = 'hand'
        if trig == 'ignite' and where is None and any(a['a'] == 'selfSS' for a in acts):
            where = next(a['loc'] for a in acts if a['a'] == 'selfSS')
        cost = parse_cost(body)
        if cost == 'unknown': continue
        if trig == 'standby' and where: continue
        quick = trig == 'ignite' and bool(re.search(r"Quick Effect|During either player's|During your opponent's|during either player's|during your opponent's|During the Battle Phase", pre))
        fx.append({'t': 'trig', 'on': trig, 'acts': acts, 'cost': cost, 'opt': 'you can' in body.lower(), 'opt1': once_all or trig == 'ignite',
                   'where': where, 'conds': conds, 'quick': quick})
        if trig == 'died':
            if re.search(r"by (?:a |an opponent's )?card effect|by the effect of", pre):
                fx[-1]['cause'] = 'effect'
            elif 'this card is destroyed' in pre:
                fx[-1]['cause'] = 'destroy'
        notes.append({'flip': '反转', 'summon': '召唤时', 'summonAny': '召唤 / 特召时', 'synchro': '同调召唤时', 'synMat': '作为同调素材时',
                      'battleKill': '战斗破坏怪兽时', 'battleDied': '被战斗破坏时', 'hit': '造成战斗伤害时',
                      'ignite': ('快速·' if quick else '') + {'hand': '手牌起动', 'gy': '墓地起动', 'both': '手牌/墓地起动'}.get(where, '起动'),
                      'died': '被破坏/送墓时', 'ss': '特殊召唤时', 'standby': '每回合'}[trig] + '：' + act_cn(acts))
    return fx, notes

def act_cn(acts):
    out = []
    for a in acts:
        t = a['a']
        if t == 'draw': out.append(f"抽 {a['n']} 张")
        elif t == 'burn': out.append(f"给予 {a['n']} 伤害")
        elif t == 'heal': out.append(f"回复 {a['n']}")
        elif t == 'destroyAll': out.append({'mon': '破坏全部怪兽', 'atk': '破坏全部攻击表示怪兽', 'card': '破坏全部卡', 'st': '破坏全部魔陷'}[a['what']] + ('（对方）' if a['who'] == 'opp' else '（双方）'))
        elif t == 'destroy': out.append(f"破坏 {a['n']} 张{'怪兽' if a['what'] == 'mon' else '魔陷' if a['what'] == 'st' else '卡'}")
        elif t == 'revive': out.append('墓地特召')
        elif t == 'deckSS': out.append('卡组特召')
        elif t == 'search': out.append('检索')
        elif t == 'salvage': out.append('墓地回收')
        elif t == 'bounce': out.append('弹回对方怪兽')
        elif t == 'pump': out.append(f"攻击力 +{a['n']}")
        elif t == 'weaken': out.append(f"对方攻击力 -{a['n']}")
        elif t == 'flipPos': out.append('改变表示形式')
        elif t == 'burnKilled': out.append('给予被破坏怪兽攻击力的伤害')
        elif t == 'handSS': out.append('手牌特召')
        elif t == 'faceDown': out.append('变成里侧守备')
        elif t == 'banish': out.append('除外对方的卡')
        elif t == 'halve': out.append('对方攻击力减半')
        elif t == 'steal': out.append('夺取控制权到回合结束')
        elif t == 'ssFrom': out.append({'hand': '手牌', 'deck': '卡组', 'gy': '墓地'}.get(a['locs'][0], '') + ('等' if len(a['locs']) > 1 else '') + '特召')
        elif t == 'selfSS': out.append('特召自身')
        elif t == 'selfDiscard': out.append(f"丢弃 {a['n']} 张手牌")
        elif t == 'negateMon': out.append('无效对方怪兽的效果')
        elif t == 'millTop': out.append(f"卡组顶 {a['n']} 张送墓")
        elif t == 'selfBurn': out.append(f"自己受到 {a['n']} 伤害")
        elif t == 'selfFaceDown': out.append('自身变里侧')
        elif t in ('selfLevel', 'selfLevelSet'): out.append('改变自身等级')
        elif t == 'selfTuner': out.append('本回合当作调整')
        elif t == 'selfSalvage': out.append('自身回到手牌')
        elif t == 'mill': out.append('卡组送墓')
        elif t == 'selfPump': out.append(f"自身攻击力 +{a['n']}")
        elif t == 'weakenAll': out.append(f"对方全部怪兽攻击力 -{a['n']}")
        elif t == 'pumpAll': out.append(f"己方全部怪兽攻击力 +{a['n']}")
        elif t == 'selfRevive': out.append('从墓地特召自身')
        elif t == 'oppDiscard': out.append('对方丢弃 1 张')
    return '、'.join(out)

def parse_spelltrap(d, desc):
    fx = []; notes = []
    race = d.get('race', '')
    is_trap = d['frameType'] == 'trap'
    # 装备魔法
    m = re.search(r'(The )?equipped monster (gains|loses) (\d+) ATK( and DEF)?', desc, re.I)
    if race == 'Equip' and m:
        n = int(m.group(3)) * (1 if m.group(2).lower() == 'gains' else -1)
        f = filt_from(desc.split('.')[0]) if re.search(r'Equip only to', desc) else {}
        fx.append({'t': 'equip', 'atk': n, 'def': n if m.group(4) else 0, 'f': f}); notes.append(f"装备：攻击力 {'+' if n > 0 else ''}{n}")
        return fx, notes
    # 场地 / 永续光环
    for m in re.finditer(r'All (face-up )?(\w[\w -]*?)(-Type)? monsters( on the field| you control)? (gain|lose) (\d+) ATK( and DEF)?', desc):
        who = m.group(2).strip()
        f = {}
        if who.upper() in ATTRS: f['attr'] = ATTRS[who.upper()]
        elif who in RACES: f['race'] = RACES[who]
        else: continue
        n = int(m.group(6)) * (1 if m.group(5) == 'gain' else -1)
        fx.append({'t': 'aura', 'f': f, 'atk': n, 'def': n if m.group(7) else 0, 'mine': m.group(4) == ' you control'})
        notes.append(f"{f.get('attr', f.get('race'))}{'属性' if 'attr' in f else '族'}怪兽攻击力 {'+' if n > 0 else ''}{n}")
    if fx: return fx, notes
    first = desc.split('\n')[0]
    first_sent = first.split('. ')[0]
    if re.search(r'Activate (1|one) of these effects|Apply (1|one) of these effects|^Your LP must|^You must|reveal 1 monster in their hand to negate', desc): return [], []
    mact = re.match(r'(Activate only (?:if|while) you control (?:a )?face-up "[^"]+")\.\s*', first)
    if mact: first_sent = mact.group(1) + ': ' + first[mact.end():].split('. ')[0]
    if re.search(r'^(If|While|When|At|During|Once|Activate only|You can only activate|This card can only be activated|You must|Activate this card only)', first_sent) and not re.search(r"^When (an|your) opponent's monster declares|^When your opponent [^:]*Summons|^When (a|an|1) monsters?(\(s\))? (is|are|would be) [^:]*Summoned|^When (a|an) (Spell|Trap) Card,? (or monster effect, )?is activated|^When this card is activated", first_sent):
        if not (':' in first_sent and cond_from(first_sent.split(':')[0]) is not None): return [], []
    if re.search(r'^(Discard|Tribute|Pay|Send|Banish|Reveal|Shuffle|Return|Select|Choose|Declare)', first_sent) and ';' not in first_sent: return [], []
    if re.search(r'^(Discard|Tribute|Pay|Send|Banish|Reveal|Shuffle|Return)', first_sent) and parse_cost(first_sent) == 'unknown': return [], []
    # 陷阱触发
    if is_trap:
        ng = None
        for line in desc.split('\n'):
            ng = parse_negate(line.lstrip('● ').split('. ')[0])
            if ng and 'targets exactly' not in line: break
            ng = None
        if ng:
            ng['hand'] = False
            fx.append(ng); notes.append('无效' + '/'.join(NEG_CN[k] for k in ng['kinds']) + '的发动' + ('并破坏' if ng['destroy'] else ''))
            return fx, notes
        if re.search(r'\bwhile\b|you have|and (you|your opponent) controls?|or more Attack Position', first_sent.split(':')[0]): return [], []
        if re.search(r'[Tt]arget 1 card', first_sent): return [], []
        if re.search(r'(When|when) (an opponent\'s|your opponent\'s|a|an) monster declares an attack|when your opponent declares an attack|when an opponent\'s monster declares a direct attack', desc):
            body1 = first_sent.split(':', 1)[-1]
            if re.search(r'You take damage|you take damage', body1): return [], []
            if ';' in body1 and parse_cost(body1) is not None: return [], []
            acts = []
            if re.search(r'destroy all (your opponent\'s )?(Attack Position monsters|monsters your opponent controls|face-up Attack Position monsters)', desc, re.I):
                acts.append({'a': 'killAllAtk' if 'Attack Position' in desc else 'killAllOpp'})
            elif re.search(r'(destroy|banish) (it|that target|the attacking monster|that monster|that attacking monster)', desc, re.I):
                acts.append({'a': 'killAttacker'})
            if re.search(r'negate (the|that) attack', desc, re.I): acts.append({'a': 'negate'})
            if re.search(r'[Cc]hange the battle position of (that|the) attacking monster|change (that|the) attacking monster to Defense Position', first): acts.append({'a': 'posAttacker'})
            if re.search(r'end the Battle Phase', desc, re.I): acts.append({'a': 'endBattle'})
            if re.search(r'inflict damage to your opponent equal to (its|the attacking monster\'s) ATK', desc, re.I): acts.append({'a': 'burnAttacker'})
            m = re.search(r'(you take no battle damage|battle damage you take .*?becomes 0)', desc, re.I)
            if m: acts.append({'a': 'noDamage'})
            extra = [a for a in parse_actions(first) if a['a'] in ('draw', 'heal', 'burn')]
            acts += extra
            if acts:
                fx.append({'t': 'onAttack', 'acts': acts}); notes.append('对方攻击宣言时：' + trap_cn(acts))
                return fx, notes
        m = re.search(r'[Ww]hen your opponent (Normal|Normal or Flip|Normal or Special|Special|Flip|Normal, Flip, or Special|Normal or Special|)\s?Summons? (a|1|a face-up|an Effect) monsters?(\(s\))?( with (\d+) or more ATK)?', desc)
        if m and ';' in first_sent and parse_cost(first_sent.split(':', 1)[-1]) is not None: m = None
        if m and re.search(r'destroy|banish|return', desc, re.I):
            fx.append({'t': 'onSummon', 'how': m.group(1) or 'Normal Special', 'atkMin': int(m.group(5)) if m.group(5) else 0,
                       'bounce': bool(re.search(r'return (it|that monster|that target) to the hand', desc))})
            notes.append('对方召唤时：' + ('弹回' if fx[-1]['bounce'] else '破坏') + '那只怪兽' + (f"（攻击力 {m.group(5)} 以上）" if m.group(5) else ''))
            return fx, notes
    if is_trap and re.search(r'You take no battle damage .*this turn', desc) and re.search(r'cannot be destroyed by battle', desc):
        fx.append({'t': 'onAttack', 'acts': [{'a': 'noDamage'}, {'a': 'protect'}]}); notes.append('对方攻击宣言时：本回合不受战斗伤害、怪兽不被战斗破坏')
        return fx, notes
    if re.search(r'[Tt]arget', first_sent) and not parse_target(first_sent): return [], []
    # 一般发动型（魔法 / 无触发条件的陷阱）
    acts = parse_actions(first_sent if not is_trap else first)
    if acts:
        s0f = first.split('. ')[0]
        body0 = s0f.split(':', 1)[1] if ':' in s0f else s0f
        cost = parse_cost(body0) if ';' in body0 else None
        if cost == 'unknown': return [], []
        if re.search(r'^(Tribute|Send|Banish|Reveal|Shuffle|Return|Activate (this card )?by|Activate only|You can only activate)', first) and ';' not in first.split('.')[0]: return [], []
        if re.search(r'(cannot|can only) (be )?activate[d]? (this card )?(unless|if|when|while)|only (if|when|while) ', first): return [], []
        cond, conds, when = None, [], None
        s0 = first.split('. ')[0]
        pre = s0.split(':')[0] if ':' in s0 else ''
        if re.search(r"(When|when) (an|your) opponent's monster declares (an|a direct) attack|When an opponent's monster declares", pre): when = 'attack'
        elif re.search(r'^(When|If) your opponent [^:]*Summons|^When (a|an|1) monsters?(\(s\))? (is|are) [^:]*Summoned', pre): when = 'summon'
        elif pre and not re.fullmatch(r'When this card is activated|When you activate this card', pre):
            cf = cond_from(pre)
            if cf is None: cond = 'unknown'
            else: conds = cf['conds']
        if re.search(r'^(Activate only|You can only activate this card) (if|when|while)', desc): cond = 'unknown'
        if cond == 'unknown': return [], []
        fx.append({'t': 'act', 'acts': acts, 'cost': cost, 'cond': cond, 'conds': conds, 'when': when})
        notes.append({'attack': '对方攻击宣言时发动：', 'summon': '对方召唤时发动：'}.get(when, '发动：') + act_cn(acts))
    return fx, notes

def trap_cn(acts):
    m = {'posAttacker': '改变攻击怪兽的表示形式', 'negateAtk': '无效那次攻击', 'selfSS': '特殊召唤这张卡', 'draw': '抽卡', 'protect': '本回合己方怪兽不被战斗破坏', 'killAllAtk': '破坏对方全部攻击表示怪兽', 'killAllOpp': '破坏对方全部怪兽', 'killAttacker': '破坏攻击怪兽', 'negate': '无效攻击',
         'endBattle': '结束战斗阶段', 'burnAttacker': '给予攻击怪兽攻击力的伤害', 'noDamage': '战斗伤害为 0'}
    return '、'.join(m.get(a['a'], act_cn([a])) for a in acts)

def synchro_req(desc):
    first = desc.split('\n')[0]
    req = {}
    m = re.match(r'"([^"]+)" \+ (1|2) or more non-Tuner', first) or re.match(r'"([^"]+)" \+ (1|2)\+ non-Tuner', first)
    if m: req['tunerName'] = m.group(1)
    m = re.match(r'1 "([^"]+)" Tuner', first)
    if m: req['tunerArch'] = m.group(1)
    m = re.match(r'1 (DARK|LIGHT|EARTH|WATER|FIRE|WIND) Tuner', first)
    if m: req['tunerAttr'] = ATTRS[m.group(1)]
    if re.search(r'(2|two) or more non-Tuner|\+ 2\+ non-Tuner', first): req['minNon'] = 2
    ok = re.match(r'(1 Tuner|1 "[^"]+" Tuner|"[^"]+"|1 (DARK|LIGHT|EARTH|WATER|FIRE|WIND) Tuner|1 Tuner monster)( Monster)? \+ (1|2)?( or more|\+)? ?non-Tuner', first)
    if re.search(r'Synchro Monster|Synchro Tuner|Dragon|Machine|Warrior|Plant|Winged|Fiend|Insect|Zombie', first.split('+')[0].replace('"', '')) and not req.get('tunerName') and not req.get('tunerArch'):
        ok = None
    if re.search(r'non-Tuner (Synchro|Dragon|Machine|Warrior|Plant|Winged|Fiend|Insect|Psychic|Zombie|Fish|monsters? with)', first): ok = None
    if re.search(r'Must (first )?be Synchro Summoned|Must be Special Summoned', desc) and 'Synchro Summoned' not in desc: ok = None
    return req if ok else None

def cn_info(c):
    t = c['text']['types']
    m = re.search(r'\]\s*([^/\n]+)/([^\n]+)', t)
    race, attr = (m.group(1).strip(), m.group(2).strip()) if m else ('', '')
    return race, CN_ATTR.get(attr, attr)

pool = []; stat = collections.Counter()
for d in allc.values():
    pid = d['id']
    if pid in custom_pids: continue
    if pid not in cdb and d['name'] in cdb_en: cdb[pid] = cdb_en[d['name']]
    if pid not in cdb: continue
    ft = d['frameType']
    if ft not in ('normal', 'effect', 'spell', 'trap', 'synchro'): continue
    if any(k in d['type'] for k in ('Pendulum', 'Token', 'Skill', 'Gemini', 'Union', 'Spirit', 'Toon')): continue
    desc = d.get('desc', '')
    if ft != 'normal' and BAD.search(desc) and d['name'] not in ALLOW: stat['bad'] += 1; continue
    if d.get('race') == 'Ritual' or d.get('race') == 'Field' and not re.search(r'All .* monsters .* (gain|lose)', desc): stat['field'] += 1; continue
    c = cdb[pid]
    name = c.get('md_name') or c.get('cn_name') or c.get('sc_name')
    text = c['text']['desc'].replace('\r\n', '\n').replace('\r', '\n').strip()
    card = {'id': 'p%d' % pid, 'pid': pid, 'name': name, 'text': text, 'en': d['name'], 'dl': pid in dl_ids}
    if ft in ('spell', 'trap'):
        card['kind'] = ft
        card['sub'] = d.get('race')  # Normal / Continuous / Equip / Quick-Play / Field / Counter
        fx, notes = parse_spelltrap(d, desc)
    else:
        if re.search(r'Cannot be Normal Summoned|cannot be Normal Summoned|Must (first )?be Special Summoned|must first be Special Summoned', desc) and ft != 'synchro':
            stat['nomi'] += 1; continue
        race, attr = cn_info(c)
        card.update({'kind': 'monster', 'mtype': ft, 'level': d.get('level', 0), 'atk': max(0, d.get('atk') or 0), 'def': max(0, d.get('def') or 0),
                     'attr': attr, 'race': race})
        if 'Tuner' in d['type'] and ft != 'synchro': card['tuner'] = True
        if 'Synchro Tuner' in d['type']: stat['syntuner'] += 1; continue
        if d.get('archetype'): card['arch'] = d['archetype']
        if ft == 'synchro':
            req = synchro_req(desc)
            if req is None: stat['synreq'] += 1; continue
            card.update(req)
        fx, notes = parse_monster(d, desc) if ft != 'normal' else ([], [])
        if 'Flip' in d['type']: card['flipM'] = True
    if d.get('archetype') and 'arch' not in card: card['arch'] = d['archetype']
    card['fx'] = fx
    card['impl_notes'] = [n for n in notes if isinstance(n, str)]
    # 实现程度：按中文原文里的①②③效果数估算
    nclauses = max(1, len(re.findall(r'[①②③④⑤]', text))) if card.get('mtype') != 'normal' else 0
    if card.get('mtype') == 'synchro': nclauses = max(0, nclauses)
    matched = len(fx)
    if nclauses == 0: card['impl'] = 'full'
    elif matched >= nclauses: card['impl'] = 'full'
    elif matched > 0: card['impl'] = 'partial'
    else: card['impl'] = 'none'
    if card['kind'] != 'monster' and not fx: card['impl'] = 'none'
    pool.append(card)

# 必选：5D's 角色卡组的关键卡和经典通用卡
MUST = {'Mystic Tomato', 'Sangan', 'Bottomless Trap Hole', 'Dimensional Prison', 'Book of Moon', 'Waboku', 'Dian Keto the Cure Master', 'Smashing Ground',
        'Black-Winged Dragon', 'Blackwing Armor Master', 'Blackwing - Sirocco the Dawn', 'Blackwing - Gale the Whirlwind', 'Blackwing - Bora the Spear',
        'Blackwing - Kris the Crack of Dawn', 'Blackwing - Shura the Blue Flame', 'Blackwing - Oroshi the Squall', 'Blackwing - Vata the Emblem of Wandering',
        'Blackwing - Fane the Steel Chain', 'Blackwing - Gladius the Midnight Sun', 'Blackwing - Elphin the Raven', 'Blackwing Armed Wing',
        'Blackwing - Silverwind the Ascendant', 'Blackwing - Nothung the Starlight', 'Blackwing Tamer - Obsidian Hawk Joe', 'Black Whirlwind',
        'Witch of the Black Rose', 'Twilight Rose Knight', 'Red Rose Dragon', 'Lonefire Blossom', 'Botanical Girl', 'Evil Thorn', 'Rose Lover',
        'Witch of the Black Forest', 'Black Rose Dragon', 'Splendid Rose', 'Magic Planter', 'Seed of Deception', 'Rose Paladin', 'White Rose Dragon',
        'Jutte Fighter', 'Gonogo', 'Stygian Security', 'Goyo Chaser', 'Goyo Predator', 'Scarlet Security', 'Security Orb', 'Trap Hole', 'Raigeki',
        'Dark Hole', 'Pot of Greed', 'Graceful Charity', 'Negate Attack', 'Magic Cylinder', 'Torrential Tribute', 'Giant Rat', 'Axe of Despair',
        'Black Pendant', 'United We Stand', 'Hinotama', 'Ookazi', 'Ancient Fairy Dragon', 'Power Tool Dragon', 'Scrap Dragon', 'Gaia Knight, the Force of Earth',
        'Trishula, Dragon of the Ice Barrier', 'Gungnir, Dragon of the Ice Barrier', 'Blue-Eyes White Dragon', 'Dark Magician', 'Summoned Skull',
        'Gemini Elf', 'Vorse Raider', 'Luster Dragon', 'Cyber Dragon', 'Marauding Captain', 'Command Knight', 'Breaker the Magical Warrior',
        # v5.2：连锁相关的经典卡
        'Magic Jammer', 'Seven Tools of the Bandit', 'Solemn Judgment', 'Trap Jammer', 'Dark Bribe', 'Negate Attack', 'Kuriboh', 'Effect Veiler',
        'Book of Moon', 'Raigeki Break', 'Dust Tornado', 'Jar of Greed', 'Sakuretsu Armor', 'Magic Drain', 'Spell Shield Type-8', 'Divine Wrath'}
# 选卡：DL 优先，已实现程度优先，同调与调整保证数量
def rank(c):
    s = 0
    s += {'full': 300, 'partial': 150, 'none': 0}[c['impl']]
    if c['dl']: s += 200
    if c.get('en') in MUST: s += 5000
    if c.get('mtype') == 'synchro': s += 120
    if c.get('tuner'): s += 80
    if c.get('mtype') == 'normal': s += 40
    if c['kind'] == 'monster' and c.get('mtype') == 'effect' and c['impl'] == 'none': s -= 60
    if c['kind'] != 'monster' and c['impl'] == 'none': s -= 150
    return -s, c['pid']
STABLE = set(json.load(open(os.path.join(ROOT, 'tools', 'pool_ids.json')))) if os.path.exists(os.path.join(ROOT, 'tools', 'pool_ids.json')) else set()
pool.sort(key=rank)
if STABLE and '--reselect' not in sys.argv:
    pick = [c for c in pool if c['pid'] in STABLE or c.get('en') in MUST]   # 卡池固定（只增不减），避免存档里的卡号失效
else:
    pick = pool[:N_TARGET]
pick.sort(key=lambda c: ({'monster': 0, 'spell': 1, 'trap': 2}[c['kind']], c.get('mtype') == 'synchro', c.get('level', 0), c['pid']))

print('候选', len(pool), '入选', len(pick), '排除统计', dict(stat))
print('类型', collections.Counter((c['kind'], c.get('mtype')) for c in pick))
print('实现', collections.Counter(c['impl'] for c in pick), 'DL', sum(c['dl'] for c in pick))
fxc = collections.Counter()
for c in pick:
    for f in c['fx']: fxc[f['t'] + (':' + f['on'] if f['t'] == 'trig' else '')] += 1
print('效果模板', fxc.most_common())

out = os.path.join(ROOT, 'src', 'cardpool.js')
with open(out, 'w') as fo:
    fo.write('// 自动生成：tools/build_pool.py。卡名与效果原文来自 ygocdb（百鸽），卡表来自 YGOPRODeck Duel Links / Master Duel。\n')
    fo.write('(function (root) {\n  const POOL = ')
    json.dump(pick, fo, ensure_ascii=False, separators=(',', ':'))
    fo.write(';\n  const CUSTOM_PID = ')
    info = {}
    for cid, pid in custom_pid.items():
        d = allc[pid]; c = cdb.get(pid)
        info[cid] = {'pid': pid, 'en': d['name'], 'arch': d.get('archetype'),
                     'official': c['text']['desc'].replace('\r\n', '\n').strip() if c else ''}
    json.dump(info, fo, ensure_ascii=False)
    fo.write(';\n  const api = { POOL, CUSTOM_PID };\n  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.YGOPool = api;\n})(this);\n')
print('写入', out, os.path.getsize(out) // 1024, 'KB')
json.dump([c['pid'] for c in pick] + list(custom_pid.values()), open(os.path.join(CACHE, 'pids.json'), 'w'))
