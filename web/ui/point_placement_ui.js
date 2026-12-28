// Both orthographic and perspective placement use the same entity defaults,
// selection and document transaction. Perspective clicks use visible brushes.
const PointPlacement = (() => {
  const {surfaceAnchor, changeClass} = UKSTypedCore.pointPlacement;

  function placeEntity(position) {
    const classname = b('point').value;
    if (!Object.hasOwn(pointTypes, classname)) bad('请选择点实体类别。');
    edit(() => {
      const entity = B.point(classname, position, pointTypes[classname]);
      doc.push(entity);
      selIds = pickFrom([entity]);
      fi = -1;
    }, '已放置 ' + classname);
  }

  function surfaceClick(event) {
    const [x, y] = loc(event, v3);
    if (x < 0 || y < 0 || x >= v3.clientWidth || y >= v3.clientHeight) return;
    const hit = directTool.hit(event);
    if (!hit) bad('请单击可见的固体表面放置点实体。');
    const frame = Surface112.frame(hit.face);
    const {base} = surfaceAnchor(frame, hit.point, 0, Surface112);
    placeEntity(base);
  }

  function drawMarkers(group) {
    const positions = [];
    for (const item of items) {
      if (item.point && visibleItem(item)) positions.push(...item.g.center);
    }
    if (positions.length) {
      const material = new T.PointsMaterial({
        color: uksLightCanvas() ? 0x1769ad : 0xffd074,
        size: 7, sizeAttenuation: false, depthWrite: false,
      });
      group.add(new T.Points(geom3(positions), material));
    }
  }

  // Generic points have no raycastable mesh. Hit-test their screen markers,
  // checking occlusion at the marker itself, even for off-centre clicks.
  function pickMarker(event) {
    const points = mode === 'point' ? items : selected();
    const [x, y] = loc(event, v3);
    const projected = new T.Vector3();
    let closest = null, best = 8;
    for (const item of points) {
      if (!item.point || !visibleItem(item)) continue;
      projected.set(...item.g.center).project(cam2);
      if (Math.abs(projected.z) > 1) continue;
      const dx = (projected.x + 1) * v3.clientWidth / 2 - x;
      const dy = (1 - projected.y) * v3.clientHeight / 2 - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= best) continue;
      const ray = new T.Raycaster();
      ray.setFromCamera(projected, cam2);
      const depth = cam2.position.distanceTo(new T.Vector3(...item.g.center));
      ray.far = depth - 0.002;
      if (ray.intersectObjects(model.children.filter(m => m.userData.ids), false).length) continue;
      best = distance;
      closest = item;
    }
    return closest;
  }

  function resourceField(grid) {
    const input = grid.querySelector('[data-key16=model]');
    if (!input) return;
    const label = input.closest('label');
    label.firstElementChild.textContent = '模型或精灵路径 · model';
    label.style.gridColumn = '1 / -1';
    input.placeholder = 'models/props/tree.mdl · sprites/fx/glow.spr';
    const options = el('datalist');
    options.id = 'bpointResources';
    for (const path of AssetView.pointResources()) options.append(UKSI18N.protect(new Option(path, path)));
    input.setAttribute('list', options.id);
    const picker = el('input');
    picker.type = 'file';
    picker.accept = '.mdl,.spr';
    picker.id = 'bpointFile';
    const browse = wbtn('选择 MDL / SPR…', () => picker.click(), 'smallb');
    browse.id = 'bpointChoose';
    const row = row10(input, browse, picker, options);
    input.style.flex = '1';
    label.append(row);
    grid.prepend(label);
    const dialog = b('modal');
    const active = () => dialog.open && input.isConnected;
    bindFilePicker172(picker, 'pointAsset', async ([file]) => {
      if (!active()) return;
      if (!/\.(mdl|spr)$/i.test(file.name)) bad('请选择 MDL 模型或 SPR 精灵。');
      const previous = input.value;
      browse.disabled = true;
      try {
        const path = await AssetView.loadPointResource(file);
        if (!active() || input.value !== previous) return;
        input.value = path;
        input.dispatchEvent(new Event('input'));
        b('error').textContent = '';
      } finally {
        browse.disabled = false;
      }
    }, error => {
      if (active()) b('error').textContent = error.message;
    });
  }

  function properties(entity, txt, readDraft) {
    const choice = el('select'), fields = el('div');
    const drafts = new Map();
    let activeClass = entity.kv.classname;
    const classes = new Set([activeClass, ...Object.keys(pointTypes).filter(inPalette)]);
    choice.id = 'bpointClass';
    for (const classname of classes) choice.add(entityOption168(classname));
    function show(values) {
      const [grid, advanced] = formFor({kv: values}, txt);
      if (activeClass === 'cycler_sprite') resourceField(grid);
      fields.replaceChildren(grid, advanced);
    }
    show(entity.kv);
    choice.onchange = () => guard(() => {
      const destination = choice.value;
      choice.value = activeClass;
      if (!classes.has(destination)) bad('请选择点实体类别。');
      const current = readDraft();
      drafts.set(activeClass, current);
      const values = changeClass(current, destination, pointTypes[destination], drafts.get(destination));
      activeClass = destination;
      choice.value = activeClass;
      txt.value = Object.entries(values).map(([key, value]) => key + '=' + value).join('\n');
      b('title').textContent = '实体属性 · ' + activeClass;
      const info = b('brushInfo16');
      if (info) info.hidden = activeClass !== entity.kv.classname;
      b('error').textContent = '';
      show(values);
    });
    const control = lab10('点实体类别', choice);
    return {
      parts: [control, fields],
      get classname() { return activeClass; },
    };
  }
  return {placeEntity, surfaceClick, drawMarkers, pickMarker, properties};
})();
