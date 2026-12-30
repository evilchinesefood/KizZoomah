// The illustrated guide, first-encounter tips and settings share one vocabulary.
(function (MZ) {
  const groups = {
    Play: [
      ['zoomies', 'Zoomies', 'Eight matches give six seconds of rapid rainbow shots.'],
      ['superZoom', 'Super Zoomies', 'Four more matches add three seconds and double points.'],
      ['megaZoom', 'Mega Zoomies', 'A ×3 combo during Super sets off a blast.'],
      ['rapid', 'Hold to fire', 'Sweep to fire repeatedly during Zoomies.'],
      ['fish', 'Golden fish', 'Shoot the fish for bonus points.'],
      ['challenges', 'Paw challenges', 'Show optional Adventure goals. Earn paws even with prompts hidden.'],
      ['tips', 'First encounters', 'Show a tip the first time each new toy appears.'],
      ['vibrate', 'Vibration', 'Feel combos on supported devices.', false],
    ],
    Powers: [
      ['swipe', 'Paw Swipe', 'Sweep away eight nearby pom-poms.'],
      ['tuna', 'Tuna', 'Start or refill Zoomies.'],
      ['rainbow', 'Rainbow', 'Clear all visible pom-poms of this color.'],
      ['shield', 'Shield', 'Rescue the chain once at the candy chute.'],
      ['feather', 'Feather', 'Fire three shots at once for six seconds.'],
      ['magnet', 'Magnet', 'Pull matching ends together faster for ten seconds.'],
      ['back', 'Reverse', 'Roll the chain backward.'],
      ['slow', 'Slow', 'Slow the incoming chain.'],
      ['bomb', 'Bomb', 'Pop nearby pom-poms.'],
      ['aim', 'Laser', 'Aim with a laser and fire faster.'],
    ],
    'Pom-poms': [
      ['wild', 'Wild', 'Match with any neighboring color.'],
      ['tangled', 'Tangled', 'Match twice to untangle and pop.'],
      ['frozen', 'Frozen', 'Pop a neighbor to thaw the ice.'],
      ['mystery', 'Mystery', 'Hit it or pop a neighbor to reveal its color.'],
      ['linked', 'Linked', 'Match both halves of the pair.'],
      ['diamond', 'Diamond', 'Pop in a combo for 200 bonus points.'],
    ],
    Display: [
      ['enhancedAim', 'Aim preview', 'Preview the landing spot and matching shots.'],
      ['contrast', 'High contrast', 'Make the pom-poms easier to tell apart.', false],
      ['environments', 'Animated worlds', 'Bring the scenery to life.'],
      ['particles', 'Sparkles and confetti', 'Choose how many effects to show.', 'full'],
      ['reduced', 'Reduce motion', 'Limit movement and flashes. System preferences also apply.', false],
      ['battery', 'Battery saver', 'Limit animation to 30 frames per second and simplify effects.', false],
    ],
    Sound: [
      ['musicVolume', 'Music', 'Home and world themes', 100],
      ['effectsVolume', 'Effects', 'Shots, pops and power-ups', 100],
      ['voiceVolume', 'Kizzy', 'Meows, chirps and purrs', 100],
      ['ambienceVolume', 'Ambience', 'Background sounds in each world', 100],
    ],
  };
  const entries = Object.values(groups).flat();
  const defaults = Object.fromEntries(entries.map(([key,,, value = true]) => [key, value]));
  const tips = Object.fromEntries([...groups.Powers, ...groups['Pom-poms']].map(([key, name, text]) => [key, name + ' · ' + text]));
  const needs = { superZoom: 'zoomies', megaZoom: 'superZoom', rapid: 'zoomies', tuna: 'zoomies' };
  const $ = id => document.getElementById(id);
  function make(tag, parent, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }

  function setup(save, apply) {
    const settings = save.settings = { ...defaults, ...save.settings };
    const dialog = $('prefs'), options = $('options');
    const controls = new Map(), tabs = new Map(), presetsByButton = new Map();
    function blocked(key) {
      return needs[key] && (!settings[needs[key]] || blocked(needs[key]));
    }
    function refresh() {
      for (const [preset, rules] of presetsByButton) {
        preset.setAttribute('aria-pressed', Object.keys(rules).every(k => settings[k] === rules[k]));
      }
      controls.forEach((el, key) => {
        el.disabled = !!blocked(key);
        if (el.type === 'checkbox') {
          el.checked = !el.disabled && settings[key];
          el.parentNode.classList.toggle('dependent', el.disabled);
        } else {
          el.value = settings[key];
          if (el.type === 'range') el.nextElementSibling.textContent = el.value + '%';
        }
      });
    }
    function change(patch) {
      Object.assign(settings, patch);
      refresh();
      apply();
    }
    function action(parent, text, act) {
      const b = make('button', parent, text);
      b.onclick = act;
      return b;
    }
    function show(name) {
      controls.clear();
      presetsByButton.clear();
      options.replaceChildren();
      tabs.forEach((b, key) => b.setAttribute('aria-pressed', key === name));
      const rows = groups[name];
      if (name === 'Play') {
        const presets = make('div', options);
        presets.className = 'presets';
        const rules = [...Object.keys(tips), 'zoomies', 'superZoom', 'megaZoom', 'fish', 'rapid', 'challenges'];
        const classic = ['back', 'slow', 'bomb', 'aim', 'zoomies', 'fish', 'rapid'];
        for (const [label, keys] of [['2.0 rules', classic], ['All features', rules]]) {
          const patch = Object.fromEntries(rules.map(k => [k, keys.includes(k)]));
          presetsByButton.set(action(presets, label, () => change(patch)), patch);
        }
        make('p', options, 'Choose 2.0 rules for the original four powers, fish and basic Zoomies. You can still change each switch.');
      } else if (name === 'Powers' || name === 'Pom-poms') {
        const presets = make('div', options);
        presets.className = 'presets';
        for (const on of [true, false]) action(presets, on ? 'All on' : 'All off', () =>
          change(Object.fromEntries(rows.map(([key]) => [key, on]))));
        make('p', options, name === 'Powers' ? 'Match a marked pom-pom to use its power. Tuna needs Zoomies.' : 'New types appear as you explore. Cozy skips obstacles.');
      } else if (name === 'Sound') {
        make('p', options, 'The music and sound buttons on Home and Pause mute these levels without changing them.');
      }
      for (const [key, title, detail] of rows) {
        const row = make('label', options);
        if (tips[key]) row.append(MZ.stamp(key));
        const copy = make('span', row);
        make('b', copy, title);
        const world = MZ.POWER_WORLD[key] || MZ.SPECIAL_WORLD[key];
        make('small', copy, world ? 'World ' + world + ' · ' + detail : detail);
        const el = make(key === 'particles' ? 'select' : 'input', row);
        el.id = 'pref-' + key;
        el.setAttribute('aria-label', title);
        if (key === 'particles') {
          for (const option of ['full', 'low', 'off']) make('option', el, option).value = option;
        } else if (typeof defaults[key] === 'number') {
          el.type = 'range';
          el.min = 0;
          el.max = 100;
          make('output', row).htmlFor = el.id;
        } else el.type = 'checkbox';
        controls.set(key, el);
        el.oninput = () => change({ [key]: el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value });
      }
      action(options, 'Reset ' + name.toLowerCase() + ' to defaults', () =>
        change(Object.fromEntries(rows.map(([key]) => [key, defaults[key]])))).className = 'reset';
      refresh();
      options.scrollTop = 0;
    }
    for (const name of Object.keys(groups)) tabs.set(name, action($('categories'), name, () => show(name)));
    $('done').onclick = () => dialog.close();
    return () => { show('Play'); dialog.showModal(); };
  }
  MZ.prefs = { setup, tips };
})(window.MZ);
