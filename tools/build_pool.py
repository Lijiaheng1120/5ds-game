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
N_TARGET = int(sys.argv[1]) if len(sys.argv) > 1 else 5000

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

def parse_actions(s):
    """一个效果句里的动作。返回 [action]"""
    acts = []
    S = s
    m = re.search(r'\bdraw (\d|one|two|three|1|2) cards?', S, re.I)
    if m: acts.append({'a': 'draw', 'n': num(m.group(1))})
    m = re.search(r'inflict (\d+) damage to your opponent', S, re.I)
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
    elif re.search(r'(target|destroy) (1|one|up to (\d)) (Spell/Trap|Spell or Trap|Spell/Trap Card|card)s?( Card)? (on the field|your opponent controls)', S, re.I) and re.search(r'destroy', S, re.I):
        m = re.search(r'up to (\d)', S)
        tgt = 'card' if re.search(r'\b(1|one|up to \d) cards?\b', S) else 'st'
        acts.append({'a': 'destroy', 'what': tgt, 'n': int(m.group(1)) if m else 1, 'side': 'opp' if 'opponent controls' in S else 'any'})
    elif re.search(r'(target|destroy) (1|one|up to (\d)) (face-up |Defense Position |Attack Position |face-down )?monsters? (your opponent controls|on the field)', S, re.I) and re.search(r'destroy', S, re.I):
        m = re.search(r'up to (\d)', S)
        acts.append({'a': 'destroy', 'what': 'mon', 'n': int(m.group(1)) if m else 1, 'side': 'opp' if 'opponent controls' in S else 'any',
                     'faceUp': bool(re.search(r'face-up', S))})
    m = re.search(r'Special Summon (1|one) (.{0,80}?)monster (from|in) (your|either player\'s|either) (GY|Graveyard)', S, re.I) \
        or re.search(r'target (1|one) (.{0,80}?)monster in (your|either) (GY|Graveyard|player\'s Graveyard)(;| and) Special Summon', S, re.I)
    if m and 'this card' not in S[:S.find('Special Summon')]:
        acts.append({'a': 'revive', 'f': filt_from(m.group(2)), 'any': 'either' in m.group(0)})
    m = re.search(r'Special Summon (1|one) (.{0,90}?)monsters?( with [^;.]{0,40}?)? from your Deck', S, re.I)
    if m: acts.append({'a': 'deckSS', 'f': filt_from(m.group(2) + ' monster' + (m.group(3) or '')), 'def': 'Defense Position' in S})
    m = re.search(r'Special Summon (1|one) (.{0,80}?)monsters? from your hand', S, re.I)
    if m and 'this card' not in m.group(2): acts.append({'a': 'handSS', 'f': filt_from(m.group(2) + ' monster')})
    m = re.search(r'send (1|one) (.{0,80}?) from your Deck to the (GY|Graveyard)', S, re.I)
    if m: acts.append({'a': 'mill', 'f': filt_from(m.group(2))})
    m = re.search(r'this card gains (\d+) ATK', S, re.I)
    if m and 'for each' not in S: acts.append({'a': 'selfPump', 'n': int(m.group(1)), 'temp': bool(re.search(r'until the end of (this|the) turn|until the End Phase', S))})
    m = re.search(r'all monsters your opponent controls lose (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'weakenAll', 'n': int(m.group(1))})
    m = re.search(r'all monsters you control gain (\d+) ATK', S, re.I)
    if m: acts.append({'a': 'pumpAll', 'n': int(m.group(1))})
    if re.search(r'Special Summon this card from your (GY|Graveyard)', S) and not acts: acts.append({'a': 'selfRevive'})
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
    if m and 'opponent' in S:
        acts.append({'a': 'flipPos', 'all': m.group(1).lower() == 'all'})
    return acts

def parse_monster(d, desc):
    fx = []; notes = []
    if re.search(r'inflict piercing (battle )?damage', desc, re.I): fx.append({'t': 'pierce'}); notes.append('贯通')
    if re.search(r'can attack (your opponent )?directly', desc, re.I): fx.append({'t': 'direct'}); notes.append('可直接攻击')
    if re.search(r'Cannot be destroyed by battle|cannot be destroyed by battle', desc) and 'once per turn' not in desc.lower():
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
    if re.search(r'can make a second attack|can attack twice', desc, re.I): fx.append({'t': 'twice'}); notes.append('可攻击 2 次')
    m = re.search(r'If (you control no monsters|your opponent controls a monster and you control no monsters|only your opponent controls a monster)[^.]*?, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'empty' if m.group(1).startswith('you control') else 'oppOnly'}); notes.append('条件满足时手牌特召')
    m = re.search(r'If you control an? "([^"]+)" monster(?: other than "[^"]+")?, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'arch', 'arch': m.group(1)}); notes.append(f'有「{m.group(1)}」时手牌特召')
    m = re.search(r'If you control a Tuner, you can Special Summon this card \(from your hand\)', desc)
    if m: fx.append({'t': 'handSS', 'cond': 'tuner'}); notes.append('有调整时手牌特召')
    sentences = re.split(r'(?<=\.)\s+|\n', desc)
    for s in sentences:
        trig = None
        if re.match(r'FLIP:', s): trig = 'flip'
        elif re.search(r'(When|If) this card is (Normal )?Summoned', s) and 'Special' not in s.split('Summoned')[0][-12:]: trig = 'summon'
        elif re.search(r'(When|If) this card is (Normal or Special|Normal or Flip) Summoned', s): trig = 'summon'
        elif re.search(r'(When|If) this card is Synchro Summoned', s): trig = 'synchro'
        elif re.search(r'(When|If) this card destroys (a|an opponent\'s|your opponent\'s) monster by battle', s): trig = 'battleKill'
        elif re.search(r'(When|If) this card is destroyed by battle', s): trig = 'battleDied'
        elif re.search(r'(When|If) this card is (destroyed|sent( from the field)? to the (GY|Graveyard))', s) and 'battle' not in s.split(':')[0]: trig = 'died'
        elif re.search(r'(When|If) this card is Special Summoned', s): trig = 'ss'
        elif re.search(r'During (each of )?your (Standby|End) Phase', s): trig = 'standby'
        elif re.search(r'(When|If) this card inflicts battle damage to your opponent', s): trig = 'hit'
        elif re.search(r'^Once per turn[:,]? (you can|You can)', s) or re.search(r'^You can (discard 1 card|pay \d+ LP)?[;:]?', s) and 'Special Summon this card' not in s:
            trig = 'ignite'
        if not trig: continue
        acts = parse_actions(s)
        if trig == 'battleKill' and re.search(r'inflict damage (to your opponent )?equal to (the|its|that monster\'s) (original )?ATK', s, re.I):
            acts.append({'a': 'burnKilled'})
        if not acts: continue
        cost = None
        m = re.search(r'[Pp]ay (\d+) LP', s)
        if m: cost = {'lp': int(m.group(1))}
        if re.search(r'discard (1|one) card', s, re.I): cost = {'discard': 1}
        if re.search(r'Tribute this card', s): cost = {'tributeSelf': True}
        fx.append({'t': 'trig', 'on': trig, 'acts': acts, 'cost': cost, 'opt': 'you can' in s.lower(), 'opt1': 'once per turn' in s.lower() or trig == 'ignite'})
        notes.append({'flip': '反转', 'summon': '召唤时', 'synchro': '同调召唤时', 'battleKill': '战斗破坏怪兽时', 'battleDied': '被战斗破坏时',
                      'hit': '造成战斗伤害时', 'ignite': '起动', 'died': '被破坏/送墓时', 'ss': '特殊召唤时', 'standby': '每回合'}[trig] + '：' + act_cn(acts))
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
    # 陷阱触发
    if is_trap:
        if re.search(r'(When|when) (an opponent\'s|your opponent\'s|a|an) monster declares an attack|when your opponent declares an attack|when an opponent\'s monster declares a direct attack', desc):
            acts = []
            if re.search(r'destroy all (your opponent\'s )?(Attack Position monsters|monsters your opponent controls|face-up Attack Position monsters)', desc, re.I):
                acts.append({'a': 'killAllAtk' if 'Attack Position' in desc else 'killAllOpp'})
            elif re.search(r'(destroy|banish) (it|that target|the attacking monster|that monster|that attacking monster)', desc, re.I):
                acts.append({'a': 'killAttacker'})
            if re.search(r'negate (the|that) attack', desc, re.I): acts.append({'a': 'negate'})
            if re.search(r'end the Battle Phase', desc, re.I): acts.append({'a': 'endBattle'})
            if re.search(r'inflict damage to your opponent equal to (its|the attacking monster\'s) ATK', desc, re.I): acts.append({'a': 'burnAttacker'})
            m = re.search(r'(you take no battle damage|battle damage you take .*?becomes 0)', desc, re.I)
            if m: acts.append({'a': 'noDamage'})
            extra = [a for a in parse_actions(desc) if a['a'] in ('draw', 'heal', 'burn')]
            acts += extra
            if acts:
                fx.append({'t': 'onAttack', 'acts': acts}); notes.append('对方攻击宣言时：' + trap_cn(acts))
                return fx, notes
        m = re.search(r'[Ww]hen your opponent (Normal|Normal or Flip|Normal or Special|Special|Flip|Normal, Flip, or Special|Normal or Special|)\s?Summons? (a|1|a face-up|an Effect) monsters?(\(s\))?( with (\d+) or more ATK)?', desc)
        if m and re.search(r'destroy|banish|return', desc, re.I):
            fx.append({'t': 'onSummon', 'how': m.group(1) or 'Normal Special', 'atkMin': int(m.group(5)) if m.group(5) else 0,
                       'bounce': bool(re.search(r'return (it|that monster|that target) to the hand', desc))})
            notes.append('对方召唤时：' + ('弹回' if fx[-1]['bounce'] else '破坏') + '那只怪兽' + (f"（攻击力 {m.group(5)} 以上）" if m.group(5) else ''))
            return fx, notes
    if is_trap and re.search(r'You take no battle damage .*this turn', desc) and re.search(r'cannot be destroyed by battle', desc):
        fx.append({'t': 'onAttack', 'acts': [{'a': 'noDamage'}, {'a': 'protect'}]}); notes.append('对方攻击宣言时：本回合不受战斗伤害、怪兽不被战斗破坏')
        return fx, notes
    # 一般发动型（魔法 / 无触发条件的陷阱）
    acts = parse_actions(first if not is_trap else desc)
    if acts:
        cost = None
        m = re.search(r'[Pp]ay (\d+) LP', desc)
        if m: cost = {'lp': int(m.group(1))}
        if re.search(r'^Discard (1|one) card', desc): cost = {'discard': 1}
        cond = None
        if re.search(r'^(Activate only|You can only activate this card) (if|when|while)', desc) or re.search(r'^If (you|your opponent) (control|has|have)', desc): cond = 'unknown'
        fx.append({'t': 'act', 'acts': acts, 'cost': cost, 'cond': cond})
        notes.append(('发动：' if not is_trap else '自己回合发动：') + act_cn(acts))
    return fx, notes

def trap_cn(acts):
    m = {'protect': '本回合己方怪兽不被战斗破坏', 'killAllAtk': '破坏对方全部攻击表示怪兽', 'killAllOpp': '破坏对方全部怪兽', 'killAttacker': '破坏攻击怪兽', 'negate': '无效攻击',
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
        'Gemini Elf', 'Vorse Raider', 'Luster Dragon', 'Cyber Dragon', 'Marauding Captain', 'Command Knight', 'Breaker the Magical Warrior'}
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
pool.sort(key=rank)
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
