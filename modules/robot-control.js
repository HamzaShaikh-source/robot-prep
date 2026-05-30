// ============================================================
// robot-control.js — ADAPTABLE API WRAPPER
// Edit these 3 lines at bootcamp to match their actual API
// ============================================================

const ROBOT_API = {
  // === EDIT THESE to match the bootcamp's actual robot API ===
  forward:   (robot) => robot.moveForward(),
  left:      (robot) => robot.turnLeft(),
  right:     (robot) => robot.turnRight(),
  canMove:   (robot) => robot.canMoveForward(),
  sense:     (robot) => robot.senseFront(),
  isAtGoal:  (robot) => robot.atGoal(),
  collect:   (robot) => {}, // some APIs auto-collect
  moveTo:    (robot, x, y) => robot.moveTo ? robot.moveTo(x, y) : false,
  // ============================================================
};

// Wraps any robot API into a consistent interface
function createRobotWrapper(robot) {
  return {
    forward: () => ROBOT_API.forward(robot),
    left:    () => ROBOT_API.left(robot),
    right:   () => ROBOT_API.right(robot),
    canMove: () => ROBOT_API.canMove(robot),
    sense:   () => ROBOT_API.sense(robot),
    atGoal:  () => ROBOT_API.isAtGoal(robot),
    collect: () => ROBOT_API.collect(robot),
    moveTo:  (x, y) => ROBOT_API.moveTo(robot, x, y),
    getScore:  () => robot.getScore ? robot.getScore() : 0,
    getSteps:  () => robot.getSteps ? robot.getSteps() : 0,
  };
}

// ============================================================
// HELPER — Safety wrapper for any strategy function
// ============================================================
function safeStrategy(strategyFn) {
  return (robot) => {
    try {
      return strategyFn(robot);
    } catch (e) {
      console.error('Strategy error:', e.message);
    }
  };
}
