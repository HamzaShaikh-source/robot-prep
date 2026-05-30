function generatePathCode(waypoints, apiMode) {
  if (!waypoints || waypoints.length < 2) {
    return wallFollowerFallback();
  }
  switch (apiMode) {
    case 'position': return generatePositionCode(waypoints);
    case 'sensor':   return generateSensorCode(waypoints);
    case 'continuous': return generateContinuousCode(waypoints);
    default:         return generateSimpleCode(waypoints);
  }
}

function wallFollowerFallback() {
  return `if(robot.canMoveForward()){robot.moveForward();}else{robot.turnLeft();}`;
}

function resetPathPlannerState() {
  window.__rp = {};
}

function planStepSequence(waypoints) {
  const seq = [];
  let facing = 1;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const c = waypoints[i], n = waypoints[i + 1];
    const dx = n.x - c.x;
    const dy = n.y - c.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    let nd;
    if (dx > 0) nd = 1;
    else if (dx < 0) nd = 3;
    else if (dy < 0) nd = 0;
    else nd = 2;
    if (nd !== facing) {
      const leftTurns = (facing - nd + 4) % 4;
      const rightTurns = (nd - facing + 4) % 4;
      if (rightTurns < leftTurns) {
        for (let t = 0; t < rightTurns; t++) seq.push('R');
      } else {
        for (let t = 0; t < leftTurns; t++) seq.push('L');
      }
      facing = nd;
    }
    for (let s = 0; s < dist; s++) seq.push('F');
  }
  return seq;
}

function generateSimpleCode(waypoints) {
  const cmds = JSON.stringify(planStepSequence(waypoints));
  return [
    `if(typeof __rp==='undefined')__rp={};`,
    `if(typeof __rp.pp==='undefined')__rp.pp={i:0,cmds:${cmds}};`,
    `if(__rp.pp.i>=__rp.pp.cmds.length)return;`,
    `const c=__rp.pp.cmds[__rp.pp.i];`,
    `if(c==='F'){robot.moveForward();__rp.pp.i++;}`,
    `else if(c==='L'){robot.turnLeft();__rp.pp.i++;}`,
    `else if(c==='R'){robot.turnRight();__rp.pp.i++;}`,
    `else{__rp.pp.i++;}`,
  ].join('\n');
}

function generatePositionCode(waypoints) {
  const wp = JSON.stringify(waypoints.map(p => [p.x, p.y]));
  return [
    `if(typeof __rp==='undefined')__rp={};`,
    `if(typeof __rp.pos==='undefined')__rp.pos={i:0,wp:${wp},stuck:0};`,
    `if(__rp.pos.i>=__rp.pos.wp.length-1)return;`,
    `const t=__rp.pos.wp[__rp.pos.i+1];`,
    `const cx=robot.getX(),cy=robot.getY();`,
    `if(cx===t[0]&&cy===t[1]){__rp.pos.stuck=0;__rp.pos.i++;return;}`,
    `if(cx<t[0]){robot.moveTo(cx+1,cy);__rp.pos.stuck=0;}`,
    `else if(cx>t[0]){robot.moveTo(cx-1,cy);__rp.pos.stuck=0;}`,
    `else if(cy<t[1]){robot.moveTo(cx,cy+1);__rp.pos.stuck=0;}`,
    `else if(cy>t[1]){robot.moveTo(cx,cy-1);__rp.pos.stuck=0;}`,
    `else if(++__rp.pos.stuck>5){__rp.pos.stuck=0;__rp.pos.i++;}`,
  ].join('\n');
}

function generateSensorCode(waypoints) {
  const cmds = JSON.stringify(planStepSequence(waypoints));
  return [
    `if(typeof __rp==='undefined')__rp={};`,
    `if(typeof __rp.pp==='undefined')__rp.pp={i:0,cmds:${cmds}};`,
    `if(__rp.pp.i>=__rp.pp.cmds.length)return;`,
    `const c=__rp.pp.cmds[__rp.pp.i];`,
    `if(c==='F'){robot.moveForward();__rp.pp.i++;}`,
    `else if(c==='L'){robot.turnLeft();__rp.pp.i++;}`,
    `else if(c==='R'){robot.turnRight();__rp.pp.i++;}`,
    `else{__rp.pp.i++;}`,
  ].join('\n');
}

function generateContinuousCode(waypoints) {
  const cmds = JSON.stringify(planStepSequence(waypoints));
  return [
    `if(typeof __rp==='undefined')__rp={};`,
    `if(typeof __rp.pp==='undefined')__rp.pp={i:0,cmds:${cmds}};`,
    `if(__rp.pp.i>=__rp.pp.cmds.length)return;`,
    `const c=__rp.pp.cmds[__rp.pp.i];`,
    `if(c==='F'){robot.move(1);__rp.pp.i++;}`,
    `else if(c==='L'){robot.rotate(-90);__rp.pp.i++;}`,
    `else if(c==='R'){robot.rotate(90);__rp.pp.i++;}`,
    `else{__rp.pp.i++;}`,
  ].join('\n');
}
