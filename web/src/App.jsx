import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Home, Dumbbell, Library as LibraryIcon, History as HistoryIcon, User,
  Plus, Minus, Check, ChevronDown, ChevronUp, ChevronRight, X, Flame, TrendingUp,
  Timer as TimerIcon, ChevronLeft, Play, Heart, Clock, CalendarDays,
  Star, Search, RotateCcw
} from "lucide-react";
import logo from "./assets/logo.png";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

/* ============================== DESIGN TOKENS ============================== */
// Minimal black / gold / heart-red palette — nod to the Heart Pirates without
// reproducing any copyrighted Jolly Roger artwork.
const C = {
  bg: "#0A0A0B",
  bg2: "#111113",
  card: "#151517",
  cardBorder: "#232326",
  green: "#E8B23D",      // primary accent (kept var name "green" to avoid a huge rename)
  greenDim: "#3A2E14",
  heart: "#D64550",      // used sparingly — streak, logo accent
  yellow: "#E8B23D",
  red: "#E5484D",
  text: "#F2F1EE",
  textDim: "#8C8C90",
  textFaint: "#525256",
};

const FONT_DISPLAY = "'Space Grotesk', 'Inter', sans-serif";
const FONT_BODY = "'Inter', sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

// App fills the full screen width up to this cap, then centers — so it scales
// naturally from phone to tablet to desktop instead of staying locked to one size.
const APP_MAX_WIDTH = 560;

const REST_SECONDS = 120;
// A working set has to actually hit this many reps before the next session's
// weight goes up — fixed, not just "matched whatever you did last time"
// (that was the bug: reps compared against themselves let weight climb
// regardless of performance).
const REP_TARGET = 8;
// Default number of working sets per exercise — priority exercises override this
// with a `sets` field on their definition.
const DEFAULT_SETS = 2;
// Weekly streak: a week (Mon–Sun) counts once you've trained on this many different days.
const WEEKLY_TARGET = 5;
// Bump this whenever DEFAULT_PROGRAM changes so saved programs get replaced on next load.
const PROGRAM_VERSION = 4;

/* ============================== LOGO ============================== */
// Original minimal skull + heart mark — inspired by the Heart Pirates' colour
// story (black / white / gold / a touch of red), not a reproduction of the
// actual copyrighted Jolly Roger design.
function HeartPiratesMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="19" stroke={C.cardBorder} strokeWidth="1.2" />
      <path d="M20 12c-4.5 0-8 3.2-8 7.4 0 3 1.9 5.2 4.3 6.4l-.6 3.4c-.1.5.3.9.8.7l3.5-1.4 3.5 1.4c.5.2.9-.2.8-.7l-.6-3.4c2.4-1.2 4.3-3.4 4.3-6.4 0-4.2-3.5-7.4-8-7.4z"
        fill={C.text} opacity="0.92" />
      <circle cx="17" cy="19" r="1.6" fill={C.bg} />
      <circle cx="23" cy="19" r="1.6" fill={C.bg} />
      <path d="M20 20.5c-1.8 2.2-4.4 2.2-4.4-.2 0-1.3 1-2.1 2.2-2.1.9 0 1.6.5 2.2 1.3.6-.8 1.3-1.3 2.2-1.3 1.2 0 2.2.8 2.2 2.1 0 2.4-2.6 2.4-4.4.2z"
        fill={C.heart} />
    </svg>
  );
}

/* ============================== EXERCISE DATA ============================== */
const EX = [
  { id: "bench-press", name: "Barbell Bench Press - Medium Grip", category: "Chest", tier: "S", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg",
    form: "Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position. From the starting position, breathe in and begin coming down slowly until the bar touches your middle chest. After a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it. Repeat the movement for the prescribed amount of repetitions. When you are done, place the bar back in the rack.",
    alts: ["machine-bench-press", "dumbbell-flyes", "cable-crossover", "dips-chest"] },
  { id: "incline-db-press", name: "Incline Dumbbell Press", category: "Chest", tier: "S+", region: "upper",
    primary: "Upper Chest", secondary: ["Front Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Incline_Dumbbell_Press/0.jpg",
    form: "Lie back on an incline bench with a dumbbell in each hand atop your thighs. The palms of your hands will be facing each other. Then, using your thighs to help push the dumbbells up, lift the dumbbells one at a time so that you can hold them at shoulder width. Once you have the dumbbells raised to shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. This will be your starting position. Be sure to keep full control of the dumbbells at all times. Then breathe out and push the dumbbells up with your chest. Lock your arms at the top, hold for a second, and then start slowly lowering the weight. Tip Ideally, lowering the weights should take about twice as long as raising them. Repeat the movement for the prescribed amount of repetitions. When you are done, place the dumbbells back on your thighs and then on the floor. This is the safest manner to release the dumbbells.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "cable-crossover"] },
  { id: "machine-bench-press", name: "Machine Chest Press", category: "Chest", tier: "S+", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Machine_Bench_Press/0.jpg",
    form: "Sit down on the Chest Press Machine and select the weight. Step on the lever provided by the machine since it will help you to bring the handles forward so that you can grab the handles and fully extend the arms. Grab the handles with a palms-down grip and lift your elbows so that your upper arms are parallel to the floor to the sides of your torso. Tip: Your forearms will be pointing forward since you are grabbing the handles. Once you bring the handles forward and extend the arms you will be at the starting position. Now bring the handles back towards you as you breathe in. Push the handles away from you as you flex your pecs and you breathe out. Hold the contraction for a second before going back to the starting position. Repeat for the recommended amount of reps. When finished step on the lever again and slowly get the handles back to their original place.",
    alts: ["bench-press", "dumbbell-flyes", "cable-crossover", "dips-chest"] },
  { id: "dumbbell-flyes", name: "Machine Chest Fly", category: "Chest", tier: "A", region: "upper",
    primary: "Mid Chest", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Butterfly/0.jpg",
    form: "Sit on the machine with your back flat on the pad. Take hold of the handles. Tip: Your upper arms should be positioned parallel to the floor; adjust the machine accordingly. This will be your starting position. Push the handles together slowly as you squeeze your chest in the middle. Breathe out during this part of the motion and hold the contraction for a second. Return back to the starting position slowly as you inhale until your chest muscles are fully stretched. Repeat for the recommended amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "cable-crossover", "dips-chest"] },
  { id: "cable-crossover", name: "Cable Crossover", category: "Chest", tier: "A", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Crossover/0.jpg",
    form: "To get yourself into the starting position, place the pulleys on a high position (above your head), select the resistance to be used and hold the pulleys in each hand. Step forward in front of an imaginary straight line between both pulleys while pulling your arms together in front of you. Your torso should have a small forward bend from the waist. This will be your starting position. With a slight bend on your elbows in order to prevent stress at the biceps tendon, extend your arms to the side (straight out at both sides) in a wide arc until you feel a stretch on your chest. Breathe in as you perform this portion of the movement. Tip: Keep in mind that throughout the movement, the arms and torso should remain stationary; the movement should only occur at the shoulder joint. Return your arms back to the starting position as you breathe out. Make sure to use the same arc of motion used to lower the weights. Hold for a second at the starting position and repeat the movement for the prescribed amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "dips-chest"] },
  { id: "low-cable-crossover", name: "Low-to-High Cable Fly", category: "Chest", tier: "S", region: "upper",
    primary: "Upper Chest", secondary: ["Front Delts"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Low_Cable_Crossover/0.jpg",
    form: "To move into the starting position, place the pulleys at the low position, select the resistance to be used and grasp a handle in each hand. Step forward, gaining tension in the pulleys. Your palms should be facing forward, hands below the waist, and your arms straight. This will be your starting position. With a slight bend in your arms, draw your hands upward and toward the midline of your body. Your hands should come together in front of your chest, palms facing up. Return your arms back to the starting position after a brief pause.",
    alts: ["incline-db-press", "cable-crossover", "dumbbell-flyes"] },
  { id: "dips-chest", name: "Dips (Chest)", category: "Chest", tier: "A", region: "upper", loadType: "bodyweight_plus",
    primary: "Mid Chest", secondary: ["Triceps", "Front Delts"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dips_-_Chest_Version/0.jpg",
    form: "For this exercise you will need access to parallel bars. To get yourself into the starting position, hold your body at arms length (arms locked) above the bars. While breathing in, lower yourself slowly with your torso leaning forward around 30 degrees or so and your elbows flared out slightly until you feel a slight stretch in the chest. Once you feel the stretch, use your chest to bring your body back to the starting position as you breathe out. Tip: Remember to squeeze the chest at the top of the movement for a second. Repeat the movement for the prescribed amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "cable-crossover"] },
  { id: "wide-grip-pulldown", name: "Wide-Grip Lat Pulldown", category: "Back", tier: "S", region: "upper",
    primary: "Lats", secondary: ["Biceps", "Upper Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Wide-Grip_Lat_Pulldown/0.jpg",
    form: "Sit down on a pull-down machine with a wide bar attached to the top pulley. Make sure that you adjust the knee pad of the machine to fit your height. These pads will prevent your body from being raised by the resistance attached to the bar. Grab the bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width. As you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position. As you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary and only the arms should move. The forearms should do no other work except for holding the bar; therefore do not try to pull down the bar using the forearms. After a second at the contracted position squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. Inhale during this portion of the movement. Repeat this motion for the prescribed amount of repetitions.",
    alts: ["weighted-pull-ups", "seated-cable-rows", "bent-over-row", "tbar-row"] },
  { id: "weighted-pull-ups", name: "Pull-Up", category: "Back", tier: "S+", region: "upper", loadType: "bodyweight_plus",
    primary: "Lats", secondary: ["Biceps", "Upper Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Weighted_Pull_Ups/0.jpg",
    form: "Attach a weight to a dip belt and secure it around your waist. Grab the pull-up bar with the palms of your hands facing forward. For a medium grip, your hands should be spaced at shoulder width. Both arms should be extended in front of you holding the bar at the chosen grip. You'll want to bring your torso back about 30 degrees while creating a curvature in your lower back and sticking your chest out. This will be your starting position. Now, exhale and pull your torso up until your head is above your hands. Concentrate on squeezing yourshoulder blades back and down as you reach the top contracted position. After a brief moment at the top contracted position, inhale and slowly lower your torso back to the starting position with your arms extended and your lats fully stretched.",
    alts: ["wide-grip-pulldown", "seated-cable-rows", "bent-over-row", "tbar-row"] },
  { id: "seated-cable-rows", name: "Seated Cable Row (Elbows Tucked)", category: "Back", tier: "S", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Biceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Seated_Cable_Rows/0.jpg",
    form: "For this exercise you will need access to a low pulley row machine with a V-bar. Note: The V-bar will enable you to have a neutral grip where the palms of your hands face each other. To get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked. Lean over as you keep the natural alignment of your back and grab the V-bar handles. With your arms extended pull back until your torso is at a 90-degree angle from your legs. Your back should be slightly arched and your chest should be sticking out. You should be feeling a nice stretch on your lats as you hold the bar in front of you. This is the starting position of the exercise. Keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it until you touch the abdominals. Breathe out as you perform that movement. At that point you should be squeezing your back muscles hard. Hold that contraction for a second and slowly go back to the original position while breathing in. Repeat for the recommended amount of repetitions.",
    alts: ["tbar-row", "wide-grip-pulldown", "weighted-pull-ups", "bent-over-row"] },
  { id: "bent-over-row", name: "Bent Over Barbell Row", category: "Back", tier: "S", region: "upper",
    primary: "Upper Back", secondary: ["Lats", "Biceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Bent_Over_Barbell_Row/0.jpg",
    form: "Holding a barbell with a pronated grip (palms facing down), bend your knees slightly and bring your torso forward, by bending at the waist, while keeping the back straight until it is almost parallel to the floor. Tip: Make sure that you keep the head up. The barbell should hang directly in front of you as your arms hang perpendicular to the floor and your torso. This is your starting position. Now, while keeping the torso stationary, breathe out and lift the barbell to you. Keep the elbows close to the body and only use the forearms to hold the weight. At the top contracted position, squeeze the back muscles and hold for a brief pause. Then inhale and slowly lower the barbell back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["wide-grip-pulldown", "weighted-pull-ups", "seated-cable-rows", "tbar-row"] },
  { id: "tbar-row", name: "T-Bar Row with Handle", category: "Back", tier: "A", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Upper Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/T-Bar_Row_with_Handle/0.jpg",
    form: "Position a bar into a landmine or in a corner to keep it from moving. Load an appropriate weight onto your end. Stand over the bar, and position a Double D row handle around the bar next to the collar. Using your hips and legs, rise to a standing position. Assume a wide stance with your hips back and your chest up. Your arms should be extended. This will be your starting position. Pull the weight to your upper abdomen by retracting the shoulder blades and flexing the elbows. Do not jerk the weight or cheat during the movement. After a brief pause, return to the starting position.",
    alts: ["seated-cable-rows", "wide-grip-pulldown", "weighted-pull-ups", "bent-over-row"] },
  { id: "barbell-shoulder-press", name: "Barbell Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Shoulder_Press/0.jpg",
    form: "Sit on a bench with back support in a squat rack. Position a barbell at a height that is just above your head. Grab the barbell with a pronated grip (palms facing forward). Once you pick up the barbell with the correct grip width, lift the bar up over your head by locking your arms. Hold at about shoulder level and slightly in front of your head. This is your starting position. Lower the bar down to the shoulders slowly as you inhale. Lift the bar back up to the starting position as you exhale. Repeat for the recommended amount of repetitions.",
    alts: ["arnold-press", "dumbbell-shoulder-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "arnold-press", name: "Arnold Dumbbell Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Arnold_Dumbbell_Press/0.jpg",
    form: "Sit on an exercise bench with back support and hold two dumbbells in front of you at about upper chest level with your palms facing your body and your elbows bent. Tip: Your arms should be next to your torso. The starting position should look like the contracted portion of a dumbbell curl. Now to perform the movement, raise the dumbbells as you rotate the palms of your hands until they are facing forward. Continue lifting the dumbbells until your arms are extended above you in straight arm position. Breathe out as you perform this portion of the movement. After a second pause at the top, begin to lower the dumbbells to the original position by rotating the palms of your hands towards you. Tip: The left arm will be rotated in a counter clockwise manner while the right one will be rotated clockwise. Breathe in as you perform this portion of the movement. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "dumbbell-shoulder-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "side-lateral-raise", name: "Side Lateral Raise", category: "Shoulders", tier: "S+", region: "upper",
    primary: "Side Delts", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Side_Lateral_Raise/0.jpg",
    form: "Pick a couple of dumbbells and stand with a straight torso and the dumbbells by your side at arms length with the palms of the hand facing you. This will be your starting position. While maintaining the torso in a stationary position (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. Continue to go up until you arms are parallel to the floor. Exhale as you execute this movement and pause for a second at the top. Lower the dumbbells back down slowly to the starting position as you inhale. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "arnold-press", "cable-rear-delt-fly", "dumbbell-shoulder-press"] },
  { id: "cable-rear-delt-fly", name: "Cable Rear Delt Fly", category: "Shoulders", tier: "A", region: "upper",
    primary: "Rear Delts", secondary: ["Upper Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Rear_Delt_Fly/0.jpg",
    form: "Adjust the pulleys to the appropriate height and adjust the weight. The pulleys should be above your head. Grab the left pulley with your right hand and the right pulley with your left hand, crossing them in front of you. This will be your starting position. Initiate the movement by moving your arms back and outward, keeping your arms straight as you execute the movement. Pause at the end of the motion before returning the handles to the start position.",
    alts: ["barbell-shoulder-press", "arnold-press", "side-lateral-raise", "dumbbell-shoulder-press"] },
  { id: "dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Shoulder_Press/0.jpg",
    form: "While holding a dumbbell in each hand, sit on a military press bench or utility bench that has back support. Place the dumbbells upright on top of your thighs. Now raise the dumbbells to shoulder height one at a time using your thighs to help propel them up into position. Make sure to rotate your wrists so that the palms of your hands are facing forward. This is your starting position. Now, exhale and push the dumbbells upward until they touch at the top. Then, after a brief pause at the top contracted position, slowly lower the weights back down to the starting position while inhaling. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "arnold-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "barbell-curl", name: "Barbell Curl", category: "Arms", tier: "S", region: "upper",
    primary: "Biceps", secondary: ["Forearms"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Curl/0.jpg",
    form: "Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position. While holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard. Slowly begin to bring the bar back to starting position as your breathe in. Repeat for the recommended amount of repetitions.",
    alts: ["hammer-curls", "preacher-curl", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "hammer-curls", name: "Hammer Curls", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hammer_Curls/0.jpg",
    form: "Stand up with your torso upright and a dumbbell on each hand being held at arms length. The elbows should be close to the torso. The palms of the hands should be facing your torso. This will be your starting position. Now, while holding your upper arm stationary, exhale and curl the weight forward while contracting the biceps. Continue to raise the weight until the biceps are fully contracted and the dumbbell is at shoulder level. Hold the contracted position for a brief moment as you squeeze the biceps. Tip: Focus on keeping the elbow stationary and only moving your forearm. After the brief pause, inhale and slowly begin the lower the dumbbells back down to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-curl", "preacher-curl", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "preacher-curl", name: "Preacher Curl", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Preacher_Curl/0.jpg",
    form: "To perform this movement you will need a preacher bench and an E-Z bar. Grab the E-Z curl bar at the close inner handle (either have someone hand you the bar which is preferable or grab the bar from the front bar rest provided by most preacher benches). The palm of your hands should be facing forward and they should be slightly tilted inwards due to the shape of the bar. With the upper arms positioned against the preacher bench pad and the chest against it, hold the E-Z Curl Bar at shoulder length. This will be your starting position. As you breathe in, slowly lower the bar until your upper arm is extended and the biceps is fully stretched. As you exhale, use the biceps to curl the weight up until your biceps is fully contracted and the bar is at shoulder height. Squeeze the biceps hard and hold this position for a second. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-curl", "hammer-curls", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "triceps-pushdown", name: "Triceps Pushdown", category: "Arms", tier: "S", region: "upper",
    primary: "Triceps", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Triceps_Pushdown/0.jpg",
    form: "Attach a straight or angled bar to a high pulley and grab with an overhand grip (palms facing down) at shoulder width. Standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. The forearms should be pointing up towards the pulley as they hold the bar. This is your starting position. Using the triceps, bring the bar down until it touches the front of your thighs and the arms are fully extended perpendicular to the floor. The upper arms should always remain stationary next to your torso and only the forearms should move. Exhale as you perform this movement. After a second hold at the contracted position, bring the bar slowly up to the starting point. Breathe in as you perform this step. Repeat for the recommended amount of repetitions.",
    alts: ["ez-bar-skullcrusher", "bench-dips", "barbell-curl", "hammer-curls"] },
  { id: "ez-bar-skullcrusher", name: "EZ-Bar Skullcrusher", category: "Arms", tier: "A", region: "upper",
    primary: "Triceps", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/EZ-Bar_Skullcrusher/0.jpg",
    form: "Using a close grip, lift the EZ bar and hold it with your elbows in as you lie on the bench. Your arms should be perpendicular to the floor. This will be your starting position. Keeping the upper arms stationary, lower the bar by allowing the elbows to flex. Inhale as you perform this portion of the movement. Pause once the bar is directly above the forehead. Lift the bar back to the starting position by extending the elbow and exhaling. Repeat.",
    alts: ["triceps-pushdown", "bench-dips", "barbell-curl", "hammer-curls"] },
  { id: "bench-dips", name: "Bench Dips", category: "Arms", tier: "B", region: "upper",
    primary: "Triceps", secondary: ["Mid Chest"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Bench_Dips/0.jpg",
    form: "For this exercise you will need to place a bench behind your back. With the bench perpendicular to your body, and while looking away from it, hold on to the bench on its edge with the hands fully extended, separated at shoulder width. The legs will be extended forward, bent at the waist and perpendicular to your torso. This will be your starting position. Slowly lower your body as you inhale by bending at the elbows until you lower yourself far enough to where there is an angle slightly smaller than 90 degrees between the upper arm and the forearm. Tip: Keep the elbows as close as possible throughout the movement. Forearms should always be pointing down. Using your triceps to bring your torso up again, lift yourself back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "ez-bar-skullcrusher", "barbell-curl", "hammer-curls"] },
  { id: "barbell-squat", name: "Barbell Squat", category: "Legs", tier: "S+", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Squat/0.jpg",
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack to just below shoulder level. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it. Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times and also maintain a straight back. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances discussed in the foot stances section). Begin to slowly lower the bar by bending the knees and hips as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees. Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly. Begin to raise the bar as you exhale by pushing the floor with the heel of your foot as you straighten the legs again and go back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["leg-press", "front-squat", "goblet-squat", "barbell-lunge"] },
  { id: "leg-press", name: "Leg Press", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leg_Press/0.jpg",
    form: "Using a leg press machine, sit down on the machine and place your legs on the platform directly in front of you at a medium (shoulder width) foot stance. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section). Lower the safety bars holding the weighted platform in place and press the platform all the way up until your legs are fully extended in front of you. Tip: Make sure that you do not lock your knees. Your torso and the legs should make a perfect 90-degree angle. This will be your starting position. As you inhale, slowly lower the platform until your upper and lower legs make a 90-degree angle. Pushing mainly with the heels of your feet and using the quadriceps go back to the starting position as you exhale. Repeat for the recommended amount of repetitions and ensure to lock the safety pins properly once you are done. You do not want that platform falling on you fully loaded.",
    alts: ["barbell-squat", "front-squat", "goblet-squat", "barbell-lunge"] },
  { id: "front-squat", name: "Front Squat (Clean Grip)", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: ["Glutes"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Front_Squat_Clean_Grip/0.jpg",
    form: "To begin, first set the bar in a rack slightly below shoulder level. Rest the bar on top of the deltoids, pushing into the clavicles, and lightly touching the throat. Your hands should be in a clean grip, touching the bar only with your fingers to help keep it in position. Lift the bar off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head and elbows up at all times. This will be your starting position. Bend at the knees, sitting down between your legs. Continue down until your hamstrings are on your calves. Keep your knees aligned with your feet by consciously using your abductors to push your knees out as you squat. Begin to raise the bar as you exhale by pushing the floor mainly with the heel or middle of your foot as you straighten the legs again and return to the starting position.",
    alts: ["barbell-squat", "leg-press", "goblet-squat", "barbell-lunge"] },
  { id: "romanian-deadlift", name: "Romanian Deadlift", category: "Legs", tier: "S", region: "lower",
    primary: "Hamstrings", secondary: ["Glutes", "Lower Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Romanian_Deadlift/0.jpg",
    form: "Put a barbell in front of you on the ground and grab it using a pronated (palms facing down) grip that a little wider than shoulder width. Tip: Depending on the weight used, you may need wrist wraps to perform the exercise and also a raised platform in order to allow for better range of motion. Bend the knees slightly and keep the shins vertical, hips back and back straight. This will be your starting position. Keeping your back and arms completely straight at all times, use your hips to lift the bar as you exhale. Tip: The movement should not be fast but steady and under control. Once you are standing completely straight up, lower the bar by pushing the hips back, only slightly bending the knees, unlike when squatting. Tip: Take a deep breath at the start of the movement and keep your chest up. Hold your breath as you lower and exhale as you complete the movement. Repeat for the recommended amount of repetitions.",
    alts: ["lying-leg-curls", "barbell-squat", "leg-press", "front-squat"] },
  { id: "lying-leg-curls", name: "Lying Leg Curls", category: "Legs", tier: "A", region: "lower",
    primary: "Hamstrings", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Lying_Leg_Curls/0.jpg",
    form: "Adjust the machine lever to fit your height and lie face down on the leg curl machine with the pad of the lever on the back of your legs (just a few inches under the calves). Tip: Preferably use a leg curl machine that is angled as opposed to flat since an angled position is more favorable for hamstrings recruitment. Keeping the torso flat on the bench, ensure your legs are fully stretched and grab the side handles of the machine. Position your toes straight (or you can also use any of the other two stances described on the foot positioning section). This will be your starting position. As you exhale, curl your legs up as far as possible without lifting the upper legs from the pad. Once you hit the fully contracted position, hold it for a second. As you inhale, bring the legs back to the initial position. Repeat for the recommended amount of repetitions.",
    alts: ["romanian-deadlift", "barbell-squat", "leg-press", "front-squat"] },
  { id: "barbell-hip-thrust", name: "Barbell Hip Thrust", category: "Legs", tier: "S", region: "lower",
    primary: "Glutes", secondary: ["Hamstrings"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Hip_Thrust/0.jpg",
    form: "Begin seated on the ground with a bench directly behind you. Have a loaded barbell over your legs. Using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise. Roll the bar so that it is directly above your hips, and lean back against the bench so that your shoulder blades are near the top of it. Begin the movement by driving through your feet, extending your hips vertically through the bar. Your weight should be supported by your shoulder blades and your feet. Extend as far as possible, then reverse the motion to return to the starting position.",
    alts: ["barbell-squat", "leg-press", "front-squat", "romanian-deadlift"] },
  { id: "standing-calf-raise", name: "Standing Barbell Calf Raise", category: "Legs", tier: "A", region: "lower",
    primary: "Calves", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Standing_Barbell_Calf_Raise/0.jpg",
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack that best matches your height. Once the correct height is chosen and the bar is loaded, step under the bar and place the bar on the back of your shoulders (slightly below the neck). Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times as looking down will get you off balance and also maintain a straight back. The knees should be kept with a slight bend; never locked. This will be your starting position. Tip: For better range of motion you may also place the ball of your feet on a wooden block but be careful as this option requires more balance and a sturdy block. Raise your heels as you breathe out by extending your ankles as high as possible and flexing your calf. Ensure that the knee is kept stationary at all times. There should be no bending at any time. Hold the contracted position by a second before you start to go back down. Go back slowly to the starting position as you breathe in by lowering your heels as you bend the ankles until calves are stretched. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-squat", "leg-press", "front-squat", "romanian-deadlift"] },
  { id: "goblet-squat", name: "Goblet Squat", category: "Legs", tier: "A", region: "lower",
    primary: "Quads", secondary: ["Glutes"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Goblet_Squat/0.jpg",
    form: "Stand holding a light kettlebell by the horns close to your chest. This will be your starting position. Squat down between your legs until your hamstrings are on your calves. Keep your chest and head up and your back straight. At the bottom position, pause and use your elbows to push your knees out. Return to the starting position, and repeat for 10-20 repetitions.",
    alts: ["barbell-squat", "leg-press", "front-squat", "barbell-lunge"] },
  { id: "barbell-lunge", name: "Barbell Lunge", category: "Legs", tier: "A", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Lunge/0.jpg",
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack just below shoulder level. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it. Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and step forward with your right leg and squat down through your hips, while keeping the torso upright and maintaining balance. Inhale as you go down. Note: Do not allow your knee to go forward beyond your toes as you come down, as this will put undue stress on the knee joint. li> Using mainly the heel of your foot, push up and go back to the starting position as you exhale. Repeat the movement for the recommended amount of repetitions and then perform with the left leg.",
    alts: ["barbell-squat", "leg-press", "front-squat", "goblet-squat"] },
  { id: "cable-crunch", name: "Cable Crunch", category: "Core", tier: "S", region: "upper",
    primary: "Abs", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Crunch/0.jpg",
    form: "Kneel below a high pulley that contains a rope attachment. Grasp cable rope attachment and lower the rope until your hands are placed next to your face. Flex your hips slightly and allow the weight to hyperextend the lower back. This will be your starting position. With the hips stationary, flex the waist as you contract the abs so that the elbows travel towards the middle of the thighs. Exhale as you perform this portion of the movement and hold the contraction for a second. Slowly return to the starting position as you inhale. Tip: Make sure that you keep constant tension on the abs throughout the movement. Also, do not choose a weight so heavy that the lower back handles the brunt of the work. Repeat for the recommended amount of repetitions.",
    alts: ["hanging-leg-raise", "plank", "reverse-crunch"] },
  { id: "hanging-leg-raise", name: "Hanging Leg Raise", category: "Core", tier: "S", region: "upper", loadType: "bodyweight_plus",
    primary: "Abs", secondary: ["Hip Flexors"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hanging_Leg_Raise/0.jpg",
    form: "Hang from a chin-up bar with both arms extended at arms length in top of you using either a wide grip or a medium grip. The legs should be straight down with the pelvis rolled slightly backwards. This will be your starting position. Raise your legs until the torso makes a 90-degree angle with the legs. Exhale as you perform this movement and hold the contraction for a second or so. Go back slowly to the starting position as you breathe in. Repeat for the recommended amount of repetitions.",
    alts: ["cable-crunch", "plank", "reverse-crunch"] },
  { id: "plank", name: "Plank", category: "Core", tier: "A", region: "upper",
    primary: "Abs", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Plank/0.jpg",
    form: "Get into a prone position on the floor, supporting your weight on your toes and your forearms. Your arms are bent and directly below the shoulder. Keep your body straight at all times, and hold this position as long as possible. To increase difficulty, an arm or leg can be raised.",
    alts: ["cable-crunch", "hanging-leg-raise", "reverse-crunch"] },
  { id: "reverse-crunch", name: "Reverse Crunch", category: "Core", tier: "A", region: "upper",
    primary: "Abs", secondary: ["Hip Flexors"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Reverse_Crunch/0.jpg",
    form: "Lie down on the floor with your legs fully extended and arms to the side of your torso with the palms on the floor. Your arms should be stationary for the entire exercise. Move your legs up so that your thighs are perpendicular to the floor and feet are together and parallel to the floor. This is the starting position. While inhaling, move your legs towards the torso as you roll your pelvis backwards and you raise your hips off the floor. At the end of this movement your knees will be touching your chest. Hold the contraction for a second and move your legs back to the starting position while exhaling. Repeat for the recommended amount of repetitions.",
    alts: ["cable-crunch", "hanging-leg-raise", "plank"] },
  { id: "jm-press", name: "JM Press", category: "Arms", tier: "S", region: "upper",
    primary: "Triceps", secondary: ["Mid Chest"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/JM_Press/0.jpg",
    form: "Start the exercise the same way you would a close grip bench press. You will lie on a flat bench while holding a barbell at arms length (fully extended) with the elbows in. However, instead of having the arms perpendicular to the torso, make sure the bar is set in a direct line above the upper chest. This will be your starting position. Now beginning from a fully extended position lower the bar down as if performing a lying triceps extension. Inhale as you perform this movement. When you reach the half way point, let the bar roll back about one inch by moving the upper arms towards your legs until they are perpendicular to the torso. Tip: Keep the bend at the elbows constant as you bring the upper arms forward. As you exhale, press the bar back up by using the triceps to perform a close grip bench press. Now go back to the starting position and start over. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "ez-bar-skullcrusher", "triceps-extension"] },
  { id: "triceps-extension", name: "Cable Rope Overhead Triceps Extension", category: "Arms", tier: "A", region: "upper",
    primary: "Triceps", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Rope_Overhead_Triceps_Extension/0.jpg",
    form: "Attach a rope to the bottom pulley of the pulley machine. Grasping the rope with both hands, extend your arms with your hands directly above your head using a neutral grip (palms facing each other). Your elbows should be in close to your head and the arms should be perpendicular to the floor with the knuckles aimed at the ceiling. This will be your starting position. Slowly lower the rope behind your head as you hold the upper arms stationary. Inhale as you perform this movement and pause when your triceps are fully stretched. Return to the starting position by flexing your triceps as you breathe out. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "jm-press", "ez-bar-skullcrusher"] },
  { id: "leg-extension", name: "Leg Extensions", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: [], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leg_Extensions/0.jpg",
    form: "For this exercise you will need to use a leg extension machine. First choose your weight and sit on the machine with your legs under the pad (feet pointed forward) and the hands holding the side bars. This will be your starting position. Tip: You will need to adjust the pad so that it falls on top of your lower leg (just above your feet). Also, make sure that your legs form a 90-degree angle between the lower and upper leg. If the angle is less than 90-degrees then that means the knee is over the toes which in turn creates undue stress at the knee joint. If the machine is designed that way, either look for another machine or just make sure that when you start executing the exercise you stop going down once you hit the 90-degree angle. Using your quadriceps, extend your legs to the maximum as you exhale. Ensure that the rest of the body remains stationary on the seat. Pause a second on the contracted position. Slowly lower the weight back to the original position as you inhale, ensuring that you do not go past the 90-degree angle limit. Repeat for the recommended amount of times.",
    alts: ["barbell-squat", "leg-press"] },
  { id: "adductor", name: "Hip Adduction Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Adductors", secondary: ["Glutes","Hamstrings"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Thigh_Adductor/0.jpg",
    form: "To begin, sit down on the adductor machine and select a weight you are comfortable with. When your legs are positioned properly on the leg pads of the machine, grip the handles on each side. Your entire upper body (from the waist up) should be stationary. This is the starting position. Slowly press against the machine with your legs to move them towards each other while exhaling. Feel the contraction for a second and begin to move your legs back to the starting position while breathing in. Note: Remember to keep your upper body stationary and avoid fast jerking motions in order to prevent any injuries from occurring. Repeat for the recommended amount of repetitions.",
    alts: ["hip-abduction", "leg-extension"] },
  { id: "sldl", name: "Stiff-Legged Barbell Deadlift", category: "Legs", tier: "S", region: "lower",
    primary: "Hamstrings", secondary: ["Glutes", "Lower Back"], image: "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Stiff-Legged_Barbell_Deadlift/0.jpg",
    form: "Grasp a bar using an overhand grip (palms facing down). You may need some wrist wraps if using a significant amount of weight. Stand with your torso straight and your legs spaced using a shoulder width or narrower stance. The knees should be slightly bent. This is your starting position. Keeping the knees stationary, lower the barbell to over the top of your feet by bending at the hips while keeping your back straight. Keep moving forward as if you were going to pick something from the floor until you feel a stretch on the hamstrings. Inhale as you perform this movement. Start bringing your torso up straight again by extending your hips until you are back at the starting position. Exhale as you perform this movement. Repeat for the recommended amount of repetitions.",
    alts: ["romanian-deadlift", "lying-leg-curls"] },
  /* ---------- v2 split additions: machine & cable focus (images: custom clipart coming) ---------- */
  { id: "incline-machine-press", name: "Incline Machine Press", category: "Chest", tier: "S+", region: "upper", sets: 3,
    primary: "Upper Chest", secondary: ["Front Delts", "Triceps"], image: null,
    form: "Set the seat so the handles line up with your upper chest at roughly a 30° press angle. Keep your shoulder blades pinned back and down against the pad. Press up and slightly in until your arms are almost locked, then lower under control until you feel a deep stretch across the upper chest. Don't let your shoulders roll forward at the bottom.",
    alts: ["incline-db-press", "low-cable-crossover", "machine-bench-press"] },
  { id: "machine-shoulder-press", name: "Machine Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"], image: null,
    form: "Adjust the seat so the handles start around chin height. Keep your back flat on the pad and your core braced. Press straight up without locking out hard, then lower slowly until your hands are level with your ears. Keep your elbows slightly in front of your body rather than flared straight out to the sides.",
    alts: ["dumbbell-shoulder-press", "barbell-shoulder-press", "arnold-press"] },
  { id: "cable-lateral-raise", name: "Cable Lateral Raise", category: "Shoulders", tier: "S+", region: "upper", sets: 3, repTarget: 12,
    primary: "Side Delts", secondary: [], image: null,
    form: "Set a single cable to the lowest position and stand side-on, holding the handle in the far hand across your body. Lean slightly away from the stack. Raise your arm out to the side, leading with the elbow, until it's level with your shoulder. Lower slowly and stop just before the weight stack touches so the side delt stays under tension. No swinging — if you need momentum, the weight is too heavy.",
    alts: ["side-lateral-raise", "cable-y-raise"] },
  { id: "single-arm-cable-pulldown", name: "Single-Arm Cable Pulldown", category: "Back", tier: "S+", region: "upper", sets: 3,
    primary: "Lats", secondary: ["Biceps"], image: null,
    form: "Set a cable high and kneel or sit slightly to the side of it, holding a D-handle with one hand. Start with your arm fully stretched overhead so you feel the lat lengthen. Pull your elbow down and in towards your hip, not behind you. Pause, then let the arm travel all the way back up into the stretch. Focus on the lower lat — this is the width builder.",
    alts: ["neutral-grip-pulldown", "wide-grip-pulldown", "weighted-pull-ups"] },
  { id: "neutral-grip-pulldown", name: "Neutral-Grip Lat Pulldown", category: "Back", tier: "S", region: "upper", sets: 3,
    primary: "Lats", secondary: ["Biceps", "Upper Back"], image: null,
    form: "Use a close or medium neutral-grip handle and lock your knees under the pads. Lean back very slightly with your chest up. Drive your elbows down towards your sides until the handle reaches your upper chest. Squeeze for a second, then let the handle rise until your arms are straight and your lats are fully stretched.",
    alts: ["single-arm-cable-pulldown", "wide-grip-pulldown", "weighted-pull-ups"] },
  { id: "chest-supported-row", name: "Chest-Supported Row (Elbows Out)", category: "Back", tier: "S+", region: "upper", sets: 3,
    primary: "Mid Back", secondary: ["Rear Delts", "Upper Back"], image: null,
    form: "Set the chest pad so you can reach the handles with your arms fully extended. Use a wide or pronated grip with your elbows flared to about 45°. Pull your elbows back and squeeze your shoulder blades together hard, keeping your chest on the pad. Lower slowly until your shoulder blades spread apart. This targets the rhomboids and mid traps for back thickness.",
    alts: ["chest-supported-tbar-row", "seated-cable-rows", "tbar-row"] },
  { id: "chest-supported-tbar-row", name: "Chest-Supported T-Bar Row", category: "Back", tier: "S", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Upper Back"], image: null,
    form: "Lie face-down on the T-bar pad with your feet set firmly. Grab the handles and let your arms hang fully stretched. Row the handles towards your lower chest, driving your elbows back. Pause at the top, then lower all the way down. Keep your chest on the pad the whole time so your lower back stays out of it.",
    alts: ["chest-supported-row", "tbar-row", "seated-cable-rows"] },
  { id: "cable-pullover", name: "Cable Pullover", category: "Back", tier: "A", region: "upper",
    primary: "Lats", secondary: [], image: null,
    form: "Attach a rope or straight bar to a high cable. Step back, hinge forward slightly and start with your arms extended overhead and a soft bend in your elbows. Sweep the handle down in an arc to your thighs using your lats, keeping your arms almost straight. Let it travel back up slowly until you feel a big stretch through your lats.",
    alts: ["single-arm-cable-pulldown", "neutral-grip-pulldown"] },
  { id: "machine-shrug", name: "Machine Shrug", category: "Back", tier: "A", region: "upper", repTarget: 10,
    primary: "Traps", secondary: [], image: null,
    form: "Stand or sit in the shrug machine with the handles at your sides and arms straight. Shrug your shoulders straight up towards your ears — don't roll them. Hold the top for a second, then lower slowly into a full stretch. Keep your arms straight; it's a shoulder movement, not a curl.",
    alts: ["cable-shrug"] },
  { id: "cable-shrug", name: "Cable Shrug", category: "Back", tier: "A", region: "upper", repTarget: 10,
    primary: "Traps", secondary: [], image: null,
    form: "Set both cables (or a straight bar) at the lowest position and stand between them with your arms straight. Shrug straight up and slightly back, hold the squeeze for a second, then lower slowly into the stretch. Cables keep tension on the traps at the bottom, where dumbbells go slack.",
    alts: ["machine-shrug"] },
  { id: "cable-y-raise", name: "Cable Y-Raise", category: "Back", tier: "A", region: "upper", repTarget: 12,
    primary: "Lower Traps", secondary: ["Side Delts", "Rear Delts"], image: null,
    form: "Cross two low cables so you're holding the left cable in your right hand and vice versa. Hinge forward slightly with a flat back. Raise your arms up and out into a Y shape, thumbs pointing up, until your arms are in line with your ears. Lower slowly. Use light weight — this is for the lower traps and shoulder health, not ego.",
    alts: ["cable-lateral-raise", "reverse-pec-deck"] },
  { id: "reverse-pec-deck", name: "Reverse Pec Deck", category: "Shoulders", tier: "S", region: "upper", repTarget: 12,
    primary: "Rear Delts", secondary: ["Upper Back"], image: null,
    form: "Sit facing the pad with the handles set so your arms start straight out in front at shoulder height. Keeping a slight bend in your elbows, sweep your arms out and back until they're in line with your body. Think about pushing out to the sides rather than squeezing your shoulder blades. Return slowly.",
    alts: ["cable-rear-delt-fly", "cable-y-raise"] },
  { id: "machine-preacher-curl", name: "Machine Preacher Curl", category: "Arms", tier: "S", region: "upper",
    primary: "Biceps", secondary: ["Forearms"], image: null,
    form: "Adjust the seat so your armpits sit snugly over the top of the pad. Start with your arms almost fully straight. Curl the handles up without lifting your elbows off the pad, squeeze at the top, then lower slowly all the way back into the stretch. The stretched bottom half is where the growth is — don't cut it short.",
    alts: ["preacher-curl", "cable-curl"] },
  { id: "cable-curl", name: "Cable Curl", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"], image: null,
    form: "Attach a straight or EZ bar to a low cable. Stand tall with your elbows pinned to your sides. Curl the bar up to your shoulders, squeeze, then lower under control until your arms are fully straight. Keep your elbows still — if they drift forward, your front delts are taking over.",
    alts: ["machine-preacher-curl", "barbell-curl"] },
  { id: "hack-squat", name: "Hack Squat", category: "Legs", tier: "S+", region: "lower",
    primary: "Quads", secondary: ["Glutes"], image: null,
    form: "Set your feet shoulder-width apart in the middle of the platform with your back flat against the pad. Release the safeties and lower until your thighs are at least parallel, letting your knees travel forward over your toes. Drive back up through your whole foot without locking out hard. Re-engage the safeties when you're done.",
    alts: ["leg-press", "barbell-squat"] },
  { id: "seated-leg-curl", name: "Seated Leg Curl", category: "Legs", tier: "S+", region: "lower",
    primary: "Hamstrings", secondary: [], image: null,
    form: "Adjust the back pad so your knees line up with the machine's pivot point and lock the thigh pad down firmly. Lean your torso slightly forward for a deeper hamstring stretch. Curl your heels down and back as far as possible, squeeze, then return slowly until your legs are almost straight.",
    alts: ["lying-leg-curls", "romanian-deadlift"] },
  { id: "machine-calf-raise", name: "Standing Calf Raise Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Calves", secondary: [], image: null,
    form: "Set the shoulder pads so you start with your knees soft and the balls of your feet on the edge of the platform. Drop your heels as low as they go and pause for a second in the stretch. Push up onto your toes as high as possible, squeeze, then lower slowly. Pausing at the bottom removes the bounce.",
    alts: ["seated-calf-raise", "standing-calf-raise"] },
  { id: "seated-calf-raise", name: "Seated Calf Raise", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Calves", secondary: [], image: null,
    form: "Sit with the pad resting on your lower thighs and the balls of your feet on the platform. Release the safety, drop your heels into a full stretch and pause. Press up as high as you can, squeeze, then lower slowly. The bent-knee position hits the soleus, which the standing version misses.",
    alts: ["machine-calf-raise", "standing-calf-raise"] },
  { id: "hip-abduction", name: "Hip Abduction Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Abductors", secondary: ["Glutes"], image: null,
    form: "Sit in the machine with the pads on the outside of your knees. Push your knees out as wide as possible, pause for a second, then return slowly without letting the weight stack touch. Leaning your torso slightly forward shifts more of the work into the glutes.",
    alts: ["adductor", "hip-thrust-machine"] },
  { id: "hip-thrust-machine", name: "Hip Thrust Machine", category: "Legs", tier: "S", region: "lower",
    primary: "Glutes", secondary: ["Hamstrings"], image: null,
    form: "Set up with your upper back on the pad and the belt or pad across your hips, feet flat and roughly shoulder-width apart. Tuck your chin and drive your hips up until your body is in a straight line from shoulders to knees. Squeeze your glutes hard at the top, then lower under control.",
    alts: ["barbell-hip-thrust", "romanian-deadlift"] },
  { id: "back-extension", name: "45° Back Extension", category: "Back", tier: "A", region: "lower", loadType: "bodyweight_plus",
    primary: "Lower Back", secondary: ["Glutes", "Hamstrings"], image: null,
    form: "Set the pad just below your hip crease. Hold a plate to your chest for added weight (log it as +kg). Lower your torso with a neutral spine until you feel a stretch in your hamstrings, then raise back up until your body is in a straight line. Don't hyperextend at the top — stop at straight.",
    alts: ["romanian-deadlift", "hip-thrust-machine"] },
  { id: "deadlift", name: "Barbell Deadlift", category: "Back", tier: "S+", region: "lower", repTarget: 6,
    primary: "Lower Back", secondary: ["Glutes", "Hamstrings", "Upper Back"], image: null,
    form: "Stand with the bar over your mid-foot, feet hip-width apart. Hinge down and grip just outside your legs. Pull the slack out of the bar, brace your core hard and keep your back flat. Push the floor away with your legs and stand up tall, keeping the bar dragging up your legs. Lower it the same way under control. Stop the set when your back starts to round — this one is taken 1–2 reps short of failure, not to it.",
    alts: ["romanian-deadlift", "back-extension", "hip-thrust-machine"] },
  { id: "cable-woodchop", name: "Cable Woodchop (High to Low)", category: "Core", tier: "A", region: "upper", repTarget: 12,
    primary: "Abs", secondary: [], image: null,
    form: "Set a cable high and stand side-on with your feet wide. Hold the handle with both hands above your far shoulder, arms almost straight. Rotate your torso and pull the handle down and across your body to the opposite hip, pivoting your back foot. Return slowly. The movement comes from rotating through your trunk — no side bending. Do both sides; log one side's reps.",
    alts: ["cable-crunch", "hanging-leg-raise"] },
];
const EX_BY_ID = Object.fromEntries(EX.map(e => [e.id, e]));
const CATEGORIES = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];

// Seed program — copied into state.program on first run, then becomes user-editable
// (add/remove exercises per day from the Split tab) and persists from there on.
const DEFAULT_PROGRAM = {
  "Push": ["incline-machine-press", "machine-bench-press", "low-cable-crossover", "machine-shoulder-press", "cable-lateral-raise", "dips-chest", "triceps-extension"],
  "Pull": ["weighted-pull-ups", "single-arm-cable-pulldown", "chest-supported-row", "seated-cable-rows", "cable-pullover", "machine-shrug", "reverse-pec-deck", "machine-preacher-curl"],
  "Legs": ["hack-squat", "leg-press", "leg-extension", "seated-leg-curl", "adductor", "machine-calf-raise", "hanging-leg-raise", "cable-crunch"],
  "Upper": ["incline-machine-press", "neutral-grip-pulldown", "chest-supported-tbar-row", "cable-lateral-raise", "cable-y-raise", "cable-shrug", "cable-curl", "triceps-pushdown"],
  "Lower": ["deadlift", "hip-thrust-machine", "lying-leg-curls", "leg-press", "hip-abduction", "seated-calf-raise", "hanging-leg-raise", "cable-crunch"],
};
const DAY_ORDER = ["Push", "Pull", "Legs", "Upper", "Lower"];

/* ============================== STORAGE HELPERS ============================== */
const STORAGE_KEY = "gymai-state-v1";
const DEFAULT_STATE = {
  bodyweightLogs: [],       // { date, weight }
  history: {},              // exerciseId -> [{ date, sets:[{weight,reps}], targetMet, warmupRating }]
  sessions: [],             // { id, day, date, durationSec, totalVolume, totalSets, completed }
  program: DEFAULT_PROGRAM, // day -> [exerciseId], user-editable from the Split tab
  programVersion: PROGRAM_VERSION,
  lastDayIndex: -1,
};

async function loadState() {
  try {
    const res = await window.storage.get(STORAGE_KEY);
    if (res && res.value) {
      const saved = { ...DEFAULT_STATE, ...JSON.parse(res.value) };
      // One-off migration: a saved program from an older split gets replaced by the
      // new default. History is keyed by exercise id, so all past logs are kept.
      if (saved.programVersion !== PROGRAM_VERSION) {
        saved.program = DEFAULT_PROGRAM;
        saved.programVersion = PROGRAM_VERSION;
      }
      return saved;
    }
  } catch (e) { /* first run, no key yet */ }
  return DEFAULT_STATE;
}
async function saveState(state) {
  try { await window.storage.set(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { console.error("GymAI storage error", e); }
}

// The in-progress workout (session) used to live only in memory, so an iOS screen
// lock or Safari reclaiming the tab would wipe out whatever was logged mid-workout.
// It's now persisted the same way the rest of the app state is.
const SESSION_STORAGE_KEY = "gymai-active-session-v1";
async function loadSession() {
  try {
    const res = await window.storage.get(SESSION_STORAGE_KEY);
    if (res && res.value) return JSON.parse(res.value);
  } catch (e) { /* no active session saved */ }
  return null;
}
async function saveSession(session) {
  try {
    if (session) await window.storage.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    else await window.storage.delete(SESSION_STORAGE_KEY);
  } catch (e) { console.error("GymAI session storage error", e); }
}

// Food log — deliberately NOT part of the single big state blob. Each day gets
// its own key ("food_log:2026-08-13") so browsing/searching across days doesn't
// require loading everything at once, and favorites get one shared key.
const FOOD_LOG_PREFIX = "food_log:";
const FOOD_FAVORITES_KEY = "food_favorites";

async function loadFoodDay(dateISO) {
  try {
    const res = await window.storage.get(FOOD_LOG_PREFIX + dateISO);
    if (res && res.value) return JSON.parse(res.value);
  } catch (e) { /* no entries yet for this day */ }
  return [];
}
async function saveFoodDay(dateISO, entries) {
  try { await window.storage.set(FOOD_LOG_PREFIX + dateISO, JSON.stringify(entries)); }
  catch (e) { console.error("Food log storage error", e); }
}
async function loadFavorites() {
  try {
    const res = await window.storage.get(FOOD_FAVORITES_KEY);
    if (res && res.value) return JSON.parse(res.value);
  } catch (e) { /* none yet */ }
  return [];
}
async function saveFavorites(list) {
  try { await window.storage.set(FOOD_FAVORITES_KEY, JSON.stringify(list)); }
  catch (e) { console.error("Food favorites storage error", e); }
}
// Lists every logged day, most recent first, for the cross-day search.
async function listFoodLogDates() {
  try {
    const res = await window.storage.list(FOOD_LOG_PREFIX);
    if (res && res.keys) return res.keys.map(k => k.slice(FOOD_LOG_PREFIX.length)).sort().reverse();
  } catch (e) { /* none yet */ }
  return [];
}

/* ============================== SMALL UTILS ============================== */
const fmt1 = (n) => (Math.round(n * 10) / 10).toString();
const todayISO = () => new Date().toISOString().slice(0, 10);
const shortDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function incrementFor(ex) {
  // Added load on bodyweight movements goes up in 2.5kg plates/dumbbells.
  if (ex.loadType === "bodyweight_plus") return 2.5;
  return ex.region === "upper" ? 1.25 : 2.5;
}

// Per-exercise rep target and set count — fall back to the global defaults.
const repTargetFor = (ex) => ex.repTarget ?? REP_TARGET;
const setsFor = (ex) => ex.sets ?? DEFAULT_SETS;
const isBodyweightPlus = (ex) => ex?.loadType === "bodyweight_plus";

const latestBodyweight = (state) =>
  state.bodyweightLogs.length ? state.bodyweightLogs[state.bodyweightLogs.length - 1].weight : 0;

// For bodyweight-plus movements the logged weight is the ADDED load, so the real
// load moved is bodyweight + added. Everything else is just the logged weight.
const effectiveWeight = (ex, weight, bodyweight) =>
  isBodyweightPlus(ex) ? (bodyweight || 0) + (weight || 0) : (weight || 0);

// "BW", "BW +5kg" for bodyweight-plus; "62.5kg" for everything else.
const formatLoad = (ex, weight) => {
  if (!isBodyweightPlus(ex)) return `${fmt1(weight || 0)}kg`;
  return weight > 0 ? `BW +${fmt1(weight)}kg` : "BW";
};

// Weekly streak — weeks run Monday to Sunday (local time). A week counts once you've
// trained on WEEKLY_TARGET different days. The current week never breaks the streak
// while it's still in progress; it only adds to it once it hits the target.
const localDayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
function weekStart(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // back to Monday
  return x.getTime();
}
function computeWeeklyStreak(sessions, now = new Date()) {
  const daysByWeek = new Map();
  for (const s of sessions) {
    const wk = weekStart(s.date);
    if (!daysByWeek.has(wk)) daysByWeek.set(wk, new Set());
    daysByWeek.get(wk).add(localDayKey(s.date));
  }
  const daysIn = (wk) => daysByWeek.get(wk)?.size || 0;
  const current = weekStart(now);
  const thisWeek = daysIn(current);
  let streak = thisWeek >= WEEKLY_TARGET ? 1 : 0;
  const cursor = new Date(current);
  for (let i = 0; i < 520; i++) {
    cursor.setDate(cursor.getDate() - 7);
    if (daysIn(weekStart(cursor)) >= WEEKLY_TARGET) streak++;
    else break;
  }
  // Best ever run of consecutive completed weeks. A missed week resets the run to 0;
  // the current in-progress week doesn't reset it.
  let best = 0;
  if (daysByWeek.size) {
    const w = new Date(Math.min(...daysByWeek.keys()));
    let run = 0;
    for (let i = 0; i < 1040 && weekStart(w) <= current; i++) {
      const wk = weekStart(w);
      if (daysIn(wk) >= WEEKLY_TARGET) { run++; best = Math.max(best, run); }
      else if (wk !== current) run = 0;
      w.setDate(w.getDate() + 7);
    }
  }
  return { streak, thisWeek, best, target: WEEKLY_TARGET };
}

const totalGymHours = (sessions) => sessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 3600;

// Compute previous/current/future progression targets for an exercise from history.
// One rule for everything: hit the exercise's rep target on every working set at
// the current weight → the weight goes up next session. For bodyweight-plus
// movements (pull-ups, dips, leg raises, back extensions) "weight" is the added
// load, starting at 0 (bodyweight only).
function computeTargets(exerciseId, history) {
  const ex = EX_BY_ID[exerciseId];
  const hist = history[exerciseId] || [];
  const bw = isBodyweightPlus(ex);
  const reps = repTargetFor(ex);
  const inc = incrementFor(ex);

  if (hist.length === 0) {
    return { previous: null, current: bw ? 0 : null, future: bw ? inc : null, suggestedReps: reps, bodyweightPlus: bw };
  }
  const last = hist[hist.length - 1];
  const prevEntry = hist.length > 1 ? hist[hist.length - 2] : null;
  const lastTopWeight = Math.max(...last.sets.map(s => s.weight || 0));
  // Only bump the weight if last session hit the rep target — otherwise keep
  // recommending the same weight until it does.
  const current = last.targetMet ? +(lastTopWeight + inc).toFixed(2) : lastTopWeight;
  const future = +(current + inc).toFixed(2);
  const previous = prevEntry ? Math.max(...prevEntry.sets.map(s => s.weight || 0)) : lastTopWeight;
  return { previous, current, future, suggestedReps: reps, bodyweightPlus: bw };
}

/* ============================== BODY MAP SVG ============================== */
const REGION_PATHS = {
  "Upper Chest": { cx: 100, cy: 78, w: 60, h: 16 },
  "Mid Chest": { cx: 100, cy: 92, w: 58, h: 16 },
  "Front Delts": { cx: 60, cy: 76, w: 18, h: 18, mirror: 140 },
  "Side Delts": { cx: 58, cy: 78, w: 16, h: 18, mirror: 142 },
  "Biceps": { cx: 55, cy: 108, w: 14, h: 26, mirror: 145 },
  "Triceps": { cx: 55, cy: 108, w: 14, h: 26, mirror: 145 },
  "Forearms": { cx: 52, cy: 140, w: 12, h: 24, mirror: 148 },
  "Abs": { cx: 100, cy: 118, w: 34, h: 34 },
  "Hip Flexors": { cx: 100, cy: 150, w: 40, h: 12 },
  "Quads": { cx: 100, cy: 200, w: 50, h: 46 },
  "Hamstrings": { cx: 100, cy: 200, w: 50, h: 46 },
  "Glutes": { cx: 100, cy: 172, w: 46, h: 20 },
  "Calves": { cx: 100, cy: 270, w: 40, h: 36 },
  "Lats": { cx: 100, cy: 100, w: 66, h: 30 },
  "Upper Back": { cx: 100, cy: 80, w: 60, h: 20 },
  "Mid Back": { cx: 100, cy: 100, w: 56, h: 22 },
  "Rear Delts": { cx: 60, cy: 76, w: 18, h: 18, mirror: 140 },
  "Lower Back": { cx: 100, cy: 140, w: 40, h: 16 },
  "Adductors": { cx: 100, cy: 210, w: 22, h: 34 },
  "Abductors": { cx: 80, cy: 178, w: 12, h: 24, mirror: 120 },
  "Traps": { cx: 100, cy: 64, w: 44, h: 12 },
  "Lower Traps": { cx: 100, cy: 112, w: 30, h: 14 },
};

function BodyMap({ primary, secondary = [] }) {
  const active = [primary, ...secondary];
  const boxes = [];
  active.forEach((region, i) => {
    const r = REGION_PATHS[region];
    if (!r) return;
    const isPrimary = region === primary;
    const color = isPrimary ? C.green : "#7CE89A55";
    boxes.push(
      <rect key={region + i} x={r.cx - r.w / 2} y={r.cy - r.h / 2} width={r.w} height={r.h}
        rx={8} fill={color} opacity={isPrimary ? 0.9 : 0.55} />
    );
    if (r.mirror) {
      boxes.push(
        <rect key={region + i + "m"} x={r.mirror - r.w / 2} y={r.cy - r.h / 2} width={r.w} height={r.h}
          rx={8} fill={color} opacity={isPrimary ? 0.9 : 0.55} />
      );
    }
  });
  return (
    <svg viewBox="0 0 200 300" width="100%" height="220" style={{ display: "block" }}>
      {/* simplified body silhouette */}
      <ellipse cx="100" cy="40" rx="16" ry="18" fill="#2A2D33" />
      <path d="M70 60 Q100 50 130 60 L140 140 Q100 155 60 140 Z" fill="#2A2D33" />
      <rect x="38" y="62" width="22" height="70" rx="10" fill="#2A2D33" />
      <rect x="140" y="62" width="22" height="70" rx="10" fill="#2A2D33" />
      <rect x="42" y="130" width="16" height="55" rx="8" fill="#23262C" />
      <rect x="142" y="130" width="16" height="55" rx="8" fill="#23262C" />
      <rect x="76" y="150" width="48" height="70" rx="12" fill="#2A2D33" />
      <rect x="76" y="215" width="20" height="70" rx="10" fill="#2A2D33" />
      <rect x="104" y="215" width="20" height="70" rx="10" fill="#2A2D33" />
      {boxes}
    </svg>
  );
}

/* ============================== SHARED UI BITS ============================== */
function TierBadge({ tier }) {
  const colors = { "S+": "#39FF6A", S: "#7CE89A", A: "#FFC53D", B: "#8A8F98" };
  return (
    <span style={{
      fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, padding: "2px 7px",
      borderRadius: 6, color: "#0A0B0D", background: colors[tier] || "#8A8F98",
    }}>{tier}</span>
  );
}

function Card({ children, style, onClick, ...rest }) {
  return (
    <div onClick={onClick} style={{
      background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 16,
      padding: 16, ...style,
    }} {...rest}>{children}</div>
  );
}

// Distinguishes a quick tap from a press-and-hold. Used on Split day cards:
// tap = view exercises read-only, long-press = open with add/remove controls.
function useLongPress(onLongPress, onTap, delay = 450) {
  const timerRef = useRef(null);
  const firedRef = useRef(false);
  const start = () => {
    firedRef.current = false;
    timerRef.current = setTimeout(() => { firedRef.current = true; onLongPress(); }, delay);
  };
  const clear = () => { if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; } };
  const end = () => { clear(); if (!firedRef.current) onTap(); };
  return {
    onPointerDown: start,
    onPointerUp: end,
    onPointerLeave: clear,
    onPointerCancel: clear,
  };
}

/* ============================== HOME SCREEN ============================== */
// Tries a custom image at /hero/<day-slug>.png first (drop your own art there),
// falls back to the exercise photo automatically if it's not present yet.
function HeroImage({ day, fallback }) {
  const slug = day.toLowerCase().replace(/\s+/g, "-");
  const customSrc = `/hero/${slug}.png`;
  const [src, setSrc] = useState(customSrc);
  useEffect(() => setSrc(customSrc), [customSrc]);
  return (
    <img src={src} alt="" onError={() => { if (src !== fallback) setSrc(fallback); }}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
  );
}

function HomeScreen({ state, activeSession, onResumeWorkout, onStartWorkout, onOpenFoodLog, foodRefreshKey, onReviewSession }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const currentWeight = state.bodyweightLogs.length
    ? state.bodyweightLogs[state.bodyweightLogs.length - 1].weight : null;
  const prevWeight = state.bodyweightLogs.length > 1
    ? state.bodyweightLogs[state.bodyweightLogs.length - 2].weight : null;
  const weightDelta = currentWeight != null && prevWeight != null ? currentWeight - prevWeight : null;

  const weekAgo = Date.now() - 7 * 86400000;
  const thisWeekSessions = state.sessions.filter(s => new Date(s.date).getTime() >= weekAgo);
  const weeklyVolume = thisWeekSessions.reduce((a, s) => a + s.totalVolume, 0);
  const prevWeekSessions = state.sessions.filter(s => {
    const t = new Date(s.date).getTime();
    return t < weekAgo && t >= weekAgo - 7 * 86400000;
  });
  const prevWeeklyVolume = prevWeekSessions.reduce((a, s) => a + s.totalVolume, 0);
  const volumeDeltaPct = prevWeeklyVolume > 0 ? Math.round(((weeklyVolume - prevWeeklyVolume) / prevWeeklyVolume) * 100) : null;

  const nextDayIndex = (state.lastDayIndex + 1) % DAY_ORDER.length;
  const nextDay = DAY_ORDER[nextDayIndex];
  const nextDayExerciseCount = state.program[nextDay].length;

  const lastSession = state.sessions[state.sessions.length - 1];
  const doneToday = !!lastSession && lastSession.date.slice(0, 10) === todayISO();
  const heroDay = doneToday ? lastSession.day : nextDay;
  const heroExId = state.program[heroDay][0] || EX[0].id;

  const strengthLifts = ["incline-machine-press", "hack-squat"];
  const { streak, thisWeek, best: bestStreak, target: weeklyTarget } = computeWeeklyStreak(state.sessions);
  const hoursTotal = totalGymHours(state.sessions);

  return (
    <div style={{ padding: "24px 16px 100px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 28 }}>
      <img src={logo} alt="GymAI" style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover" }} />
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: 0.5 }}>CORAZON</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: C.textFaint }}>
            {now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
            {" · "}
            {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      </div>

      {activeSession && (
        <div onClick={onResumeWorkout} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
          padding: "12px 14px", borderRadius: 14, background: C.greenDim, border: `1px solid ${C.green}55`,
          marginBottom: 12, cursor: "pointer",
        }}>
          <div>
            <div style={{ fontSize: 12, color: C.green, fontWeight: 700 }}>Workout in progress · {activeSession.day}</div>
            <div style={{ fontSize: 11, color: C.textDim, marginTop: 1 }}>Tap to resume where you left off</div>
          </div>
          <Play size={16} color={C.green} fill={C.green} />
        </div>
      )}

      {/* Today's workout — hero banner with a slot for your own custom artwork.
          Drop an image at public/hero/<day-slug>.png (e.g. public/hero/push.png) and it
          shows automatically. Until then it falls back to the day's lead exercise photo.
          Once today's session is logged, this switches to a "completed" framing and
          tapping it reviews what you did — it will NOT start tomorrow's day early. */}
      <div onClick={() => doneToday ? onReviewSession(lastSession) : onStartWorkout(nextDay)} style={{
        position: "relative", marginBottom: 12, cursor: "pointer", borderRadius: 18,
        overflow: "hidden", height: 190, border: `1px solid ${C.cardBorder}`, background: C.card,
      }}>
        <HeroImage day={heroDay} fallback={EX_BY_ID[heroExId]?.image || undefined} />
        <div style={{
          position: "absolute", inset: 0,
          background: `linear-gradient(180deg, rgba(10,10,11,0.15) 0%, rgba(10,10,11,0.55) 55%, rgba(10,10,11,0.94) 100%)`,
        }} />
        <div style={{ position: "absolute", left: 18, right: 18, bottom: 16, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, color: doneToday ? C.textDim : C.green, textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>
              {doneToday ? "Today you completed" : "Today's workout is"}
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 30, fontWeight: 700, color: C.text, marginTop: 2, lineHeight: 1 }}>
              {doneToday ? lastSession.day : nextDay}
            </div>
            <div style={{ fontSize: 12, color: "#D7D7D9", marginTop: 4 }}>
              {doneToday ? `Tap to review · Tomorrow: ${nextDay}` : `${nextDayExerciseCount} exercises`}
            </div>
          </div>
          <div style={{
            width: 44, height: 44, borderRadius: "50%", background: doneToday ? C.cardBorder : C.green,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            {doneToday ? <Check size={18} color={C.green} /> : <Play size={18} color="#0A0A0B" fill="#0A0A0B" />}
          </div>
        </div>
      </div>


      {/* Streak + total hours */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Heart size={13} color={C.heart} fill={C.heart} />
            <div style={{ fontSize: 12, color: C.textDim }}>Streak</div>
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.text, marginTop: 4 }}>
            {streak} <span style={{ fontSize: 13, color: C.textFaint, fontWeight: 400 }}>week{streak === 1 ? "" : "s"}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
            {Array.from({ length: weeklyTarget }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i < thisWeek ? C.heart : C.cardBorder }} />
            ))}
          </div>
          <div style={{ fontSize: 11, color: C.textFaint, marginTop: 4 }}>
            {Math.min(thisWeek, weeklyTarget)}/{weeklyTarget} this week{thisWeek >= weeklyTarget ? " · locked in" : ""}
          </div>
          {bestStreak > streak && (
            <div style={{ fontSize: 11, color: C.textFaint, marginTop: 2 }}>Best: {bestStreak} week{bestStreak === 1 ? "" : "s"}</div>
          )}
        </Card>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Clock size={13} color={C.textDim} />
            <div style={{ fontSize: 12, color: C.textDim }}>Time in Gym</div>
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.text, marginTop: 4 }}>
            {fmt1(hoursTotal)}<span style={{ fontSize: 13, color: C.textFaint, fontWeight: 400 }}>h</span>
          </div>
          <div style={{ fontSize: 11, color: C.textFaint, marginTop: 2 }}>{state.sessions.length} sessions logged</div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <Card>
          <div style={{ fontSize: 12, color: C.textDim }}>Bodyweight</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: C.text, marginTop: 4 }}>
            {currentWeight != null ? `${fmt1(currentWeight)}kg` : "—"}
          </div>
          {weightDelta != null && (
            <div style={{ fontSize: 12, color: weightDelta >= 0 ? C.green : C.red, marginTop: 2 }}>
              {weightDelta >= 0 ? "↑" : "↓"} {fmt1(Math.abs(weightDelta))}kg
            </div>
          )}
        </Card>
        <Card>
          <div style={{ fontSize: 12, color: C.textDim }}>Weekly Volume</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: C.text, marginTop: 4 }}>
            {weeklyVolume.toLocaleString()}kg
          </div>
          {volumeDeltaPct != null && (
            <div style={{ fontSize: 12, color: volumeDeltaPct >= 0 ? C.green : C.red, marginTop: 2 }}>
              {volumeDeltaPct >= 0 ? "↑" : "↓"} {Math.abs(volumeDeltaPct)}%
            </div>
          )}
        </Card>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 10 }}>Strength Progress</div>
        {strengthLifts.map(id => {
          const hist = state.history[id] || [];
          if (hist.length === 0) return (
            <div key={id} style={{ fontSize: 13, color: C.textFaint, marginBottom: 8 }}>
              {EX_BY_ID[id].name} — no data yet
            </div>
          );
          const first = Math.max(...hist[0].sets.map(s => s.weight || 0));
          const latest = Math.max(...hist[hist.length - 1].sets.map(s => s.weight || 0));
          return (
            <div key={id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ fontSize: 14, color: C.text }}>{EX_BY_ID[id].name}</div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.textDim, display: "flex", alignItems: "center", gap: 6 }}>
                {fmt1(first)}kg <ChevronRight size={12} color={C.textFaint} /> <span style={{ color: C.green, fontWeight: 700 }}>{fmt1(latest)}kg</span>
              </div>
            </div>
          );
        })}
      </Card>

      <TodayMacrosWidget onOpen={onOpenFoodLog} refreshKey={foodRefreshKey} />
    </div>
  );
}

const KCAL_GOAL = 3000;

// Lightweight Home widget — loads just today's total so it doesn't need the full
// food log sheet mounted. Tapping it opens FoodLogSheet for the full experience.
function TodayMacrosWidget({ onOpen, refreshKey }) {
  const [total, setTotal] = useState(null);
  const [macros, setMacros] = useState({ protein: 0, carbs: 0, fat: 0 });

  useEffect(() => {
    let cancelled = false;
    loadFoodDay(todayISO()).then(entries => {
      if (cancelled) return;
      setTotal(entries.reduce((a, e) => a + (e.kcal || 0), 0));
      setMacros({
        protein: entries.reduce((a, e) => a + (e.protein || 0), 0),
        carbs: entries.reduce((a, e) => a + (e.carbs || 0), 0),
        fat: entries.reduce((a, e) => a + (e.fat || 0), 0),
      });
    });
    return () => { cancelled = true; };
  }, [refreshKey]);

  const shown = total ?? 0;
  const pct = Math.min(100, Math.round((shown / KCAL_GOAL) * 100));
  const over = shown > KCAL_GOAL;

  return (
    <Card onClick={onOpen} style={{ cursor: "pointer" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <div style={{ fontSize: 12, color: C.textDim }}>Macros Today</div>
        <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: over ? C.red : C.text }}>
          {shown.toLocaleString()} / {KCAL_GOAL.toLocaleString()} kcal
        </div>
      </div>
      <div style={{ height: 6, borderRadius: 4, background: C.bg2, overflow: "hidden", marginBottom: 10 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: over ? C.red : C.green, transition: "width .3s" }} />
      </div>
      <div style={{ display: "flex", gap: 14, fontSize: 11, color: C.textFaint }}>
        <span>P {Math.round(macros.protein)}g</span>
        <span>C {Math.round(macros.carbs)}g</span>
        <span>F {Math.round(macros.fat)}g</span>
        <span style={{ marginLeft: "auto", color: C.textDim }}>Tap to log →</span>
      </div>
    </Card>
  );
}

function shiftDateISO(iso, deltaDays) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}
function dayLabel(iso) {
  if (iso === todayISO()) return "Today";
  if (iso === shiftDateISO(todayISO(), -1)) return "Yesterday";
  return new Date(iso + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

/* ============================== FOOD LOG SHEET ============================== */
function FoodLogSheet({ onClose, onChanged }) {
  const [currentDate, setCurrentDate] = useState(todayISO());
  const [entries, setEntries] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => { loadFoodDay(currentDate).then(setEntries); }, [currentDate]);
  useEffect(() => { loadFavorites().then(setFavorites); }, []);

  const persistDay = async (date, updated) => {
    await saveFoodDay(date, updated);
    if (date === currentDate) setEntries(updated);
    onChanged();
  };

  const addEntry = async () => {
    const k = parseInt(kcal, 10);
    if (!name.trim() || !k) return;
    const entry = {
      id: Date.now(), name: name.trim(), kcal: k,
      protein: parseFloat(protein) || 0, carbs: parseFloat(carbs) || 0, fat: parseFloat(fat) || 0,
      time: new Date().toISOString(),
    };
    await persistDay(currentDate, [...entries, entry]);
    setName(""); setKcal(""); setProtein(""); setCarbs(""); setFat("");
  };

  const deleteEntry = async (id) => {
    await persistDay(currentDate, entries.filter(e => e.id !== id));
  };

  const isFavorited = (item) => favorites.some(f => f.name.toLowerCase() === item.name.toLowerCase());
  const toggleFavorite = async (item) => {
    const already = isFavorited(item);
    const updated = already
      ? favorites.filter(f => f.name.toLowerCase() !== item.name.toLowerCase())
      : [...favorites, { id: Date.now(), name: item.name, kcal: item.kcal, protein: item.protein || 0, carbs: item.carbs || 0, fat: item.fat || 0 }];
    setFavorites(updated);
    await saveFavorites(updated);
  };

  // Re-adds any item (favorite, search result, or past entry) as a fresh entry on TODAY,
  // regardless of which day is currently being viewed.
  const logAgain = async (item) => {
    const today = todayISO();
    const todaysEntries = today === currentDate ? entries : await loadFoodDay(today);
    const entry = {
      id: Date.now(), name: item.name, kcal: item.kcal,
      protein: item.protein || 0, carbs: item.carbs || 0, fat: item.fat || 0,
      time: new Date().toISOString(),
    };
    await persistDay(today, [...todaysEntries, entry]);
  };

  const runSearch = async (q) => {
    setQuery(q);
    if (!q.trim()) { setSearchResults(null); return; }
    setSearching(true);
    const dates = await listFoodLogDates();
    const results = [];
    for (const d of dates) {
      const dayEntries = await loadFoodDay(d);
      dayEntries.forEach(e => {
        if (e.name.toLowerCase().includes(q.trim().toLowerCase())) results.push({ ...e, date: d });
      });
      if (results.length >= 30) break;
    }
    setSearchResults(results.slice(0, 30));
    setSearching(false);
  };

  const total = entries.reduce((a, e) => a + e.kcal, 0);
  const macroTotals = {
    protein: entries.reduce((a, e) => a + (e.protein || 0), 0),
    carbs: entries.reduce((a, e) => a + (e.carbs || 0), 0),
    fat: entries.reduce((a, e) => a + (e.fat || 0), 0),
  };
  const pct = Math.min(100, Math.round((total / KCAL_GOAL) * 100));
  const over = total > KCAL_GOAL;
  const isToday = currentDate === todayISO();

  const EntryRow = ({ item, showDate }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: `1px solid ${C.cardBorder}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: C.text }}>{item.name}</div>
        <div style={{ fontSize: 11, color: C.textFaint, marginTop: 1 }}>
          {item.kcal} kcal · P{Math.round(item.protein || 0)} C{Math.round(item.carbs || 0)} F{Math.round(item.fat || 0)}
          {showDate && item.date ? ` · ${shortDate(item.date)}` : ""}
        </div>
      </div>
      <button onClick={() => toggleFavorite(item)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, flexShrink: 0 }}>
        <Star size={15} color={isFavorited(item) ? C.green : C.textFaint} fill={isFavorited(item) ? C.green : "none"} />
      </button>
      <button onClick={() => logAgain(item)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, flexShrink: 0 }}>
        <RotateCcw size={15} color={C.textFaint} />
      </button>
      {item.id !== undefined && !showDate && (
        <button onClick={() => deleteEntry(item.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, flexShrink: 0 }}>
          <X size={14} color={C.textFaint} />
        </button>
      )}
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 60, display: "flex", alignItems: "flex-end" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.bg2, borderRadius: "20px 20px 0 0", width: "100%", maxHeight: "88vh", overflowY: "auto", padding: 20,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 700, color: C.text }}>Food Log</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer" }}><X size={22} /></button>
        </div>

        {/* Day navigation */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <button onClick={() => setCurrentDate(shiftDateISO(currentDate, -1))} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer", padding: 6 }}>
            <ChevronLeft size={20} />
          </button>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 600, color: C.text }}>{dayLabel(currentDate)}</div>
          <button onClick={() => !isToday && setCurrentDate(shiftDateISO(currentDate, 1))} disabled={isToday} style={{
            background: "none", border: "none", color: isToday ? C.textFaint : C.textDim, cursor: isToday ? "default" : "pointer",
            padding: 6, opacity: isToday ? 0.3 : 1,
          }}><ChevronRight size={20} /></button>
        </div>

        {/* Totals */}
        <Card style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: C.textDim }}>Total</div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: over ? C.red : C.text }}>
              {total.toLocaleString()} / {KCAL_GOAL.toLocaleString()} kcal
            </div>
          </div>
          <div style={{ height: 6, borderRadius: 4, background: C.bg, overflow: "hidden", marginBottom: 10 }}>
            <div style={{ height: "100%", width: `${pct}%`, background: over ? C.red : C.green, transition: "width .3s" }} />
          </div>
          <div style={{ display: "flex", gap: 16, fontSize: 12, color: C.textDim }}>
            <span>Protein {Math.round(macroTotals.protein)}g</span>
            <span>Carbs {Math.round(macroTotals.carbs)}g</span>
            <span>Fat {Math.round(macroTotals.fat)}g</span>
          </div>
        </Card>

        {/* Add entry */}
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Add Entry</div>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Food name" style={{ ...inputStyle, width: "100%", marginBottom: 8 }} />
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input value={kcal} onChange={e => setKcal(e.target.value)} onFocus={e => e.target.select()} type="number" placeholder="kcal" style={inputStyle} />
            <input value={protein} onChange={e => setProtein(e.target.value)} onFocus={e => e.target.select()} type="number" placeholder="protein g" style={inputStyle} />
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input value={carbs} onChange={e => setCarbs(e.target.value)} onFocus={e => e.target.select()} type="number" placeholder="carbs g" style={inputStyle} />
            <input value={fat} onChange={e => setFat(e.target.value)} onFocus={e => e.target.select()} type="number" placeholder="fat g" style={inputStyle} />
          </div>
          <button onClick={addEntry} style={{
            width: "100%", padding: "10px 0", borderRadius: 8, border: "none", background: C.green, color: "#0A0A0B",
            fontWeight: 700, cursor: "pointer", fontSize: 13,
          }}>Add</button>
        </Card>

        {/* Entries for this day */}
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 4 }}>Entries</div>
          {entries.length === 0 && <div style={{ fontSize: 12, color: C.textFaint, padding: "8px 0" }}>Nothing logged this day.</div>}
          {entries.map(e => <EntryRow key={e.id} item={e} />)}
        </Card>

        {/* Favorites */}
        {favorites.length > 0 && (
          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 4 }}>Favorites</div>
            {favorites.map(f => <EntryRow key={f.id} item={f} />)}
          </Card>
        )}

        {/* Search across all days */}
        <Card>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Search Past Entries</div>
          <div style={{ position: "relative", marginBottom: 8 }}>
            <Search size={14} color={C.textFaint} style={{ position: "absolute", left: 10, top: 10 }} />
            <input value={query} onChange={e => runSearch(e.target.value)} placeholder="Search by food name"
              style={{ ...inputStyle, width: "100%", paddingLeft: 30 }} />
          </div>
          {searching && <div style={{ fontSize: 12, color: C.textFaint }}>Searching…</div>}
          {searchResults && !searching && searchResults.length === 0 && (
            <div style={{ fontSize: 12, color: C.textFaint }}>No matches.</div>
          )}
          {searchResults && !searching && searchResults.map((r, i) => <EntryRow key={r.id + "-" + i} item={r} showDate />)}
        </Card>
      </div>
    </div>
  );
}

/* ============================== WORKOUT SCREEN ============================== */
function WarmupRating({ value, onChange }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, color: C.textDim, marginBottom: 6 }}>How prepared did this warm-up make you feel?</div>
      <div style={{ display: "flex", gap: 6 }}>
        {[1,2,3,4,5,6,7,8,9].map(n => (
          <button key={n} onClick={() => onChange(n)} style={{
            flex: 1, padding: "8px 0", borderRadius: 8, border: `1px solid ${value === n ? C.green : C.cardBorder}`,
            background: value === n ? C.greenDim : "transparent", color: value === n ? C.green : C.textDim,
            fontFamily: FONT_MONO, fontSize: 12, cursor: "pointer",
          }}>{n}</button>
        ))}
      </div>
    </div>
  );
}

function TargetLadder({ targets, ex }) {
  const { previous, current, future, suggestedReps } = targets;
  const Row = ({ label, val, style }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", ...style }}>
      <span style={{ fontSize: 11, color: C.textFaint, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</span>
      <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>{val != null ? formatLoad(ex, val) : "—"}</span>
    </div>
  );
  return (
    <div style={{ borderLeft: `2px solid ${C.cardBorder}`, paddingLeft: 10, marginTop: 10 }}>
      <Row label="Future" val={future} style={{ color: C.textFaint, opacity: 0.7 }} />
      <Row label="Current Target" val={current} style={{ color: C.green, fontWeight: 700 }} />
      <Row label="Previous" val={previous} style={{ color: C.textDim }} />
      <div style={{ fontSize: 11, color: C.textFaint, paddingTop: 4 }}>Hit {suggestedReps} reps on every set to move up</div>
    </div>
  );
}

function SetRow({ set, idx, onChange, onToggle, onRemove, bodyweightPlus }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: `1px solid ${C.cardBorder}` }}>
      <div style={{ width: 50, fontSize: 12, color: C.textDim, fontFamily: FONT_MONO }}>Set {idx + 1}</div>
      {bodyweightPlus && <div style={{ fontSize: 11, color: C.textFaint, fontFamily: FONT_MONO, flexShrink: 0 }}>BW +</div>}
      <input type="number" inputMode="decimal" value={set.weight} onChange={e => onChange({ ...set, weight: parseFloat(e.target.value) || 0 })}
        onFocus={e => e.target.select()} placeholder={bodyweightPlus ? "+kg" : "kg"} style={inputStyle} />
      <input type="number" value={set.reps} onChange={e => onChange({ ...set, reps: parseInt(e.target.value) || 0 })}
        onFocus={e => e.target.select()} placeholder="reps" style={inputStyle} />
      <button onClick={onToggle} style={{
        width: 32, height: 32, borderRadius: 8, border: `1px solid ${set.done ? C.green : C.cardBorder}`,
        background: set.done ? C.green : "transparent", color: set.done ? "#08120C" : C.textFaint,
        display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
      }}><Check size={16} /></button>
      <button onClick={onRemove} style={{ background: "none", border: "none", color: C.textFaint, cursor: "pointer", flexShrink: 0 }}>
        <X size={14} />
      </button>
    </div>
  );
}
const inputStyle = {
  flex: 1, background: C.bg2, border: `1px solid ${C.cardBorder}`, borderRadius: 8,
  padding: "7px 8px", color: C.text, fontFamily: FONT_MONO, fontSize: 13, minWidth: 0,
};

function ExerciseCard({ item, history, expanded, onToggleExpand, onUpdate, onStartRest }) {
  const ex = EX_BY_ID[item.exerciseId];
  const bodyweightPlus = isBodyweightPlus(ex);
  const targets = computeTargets(item.exerciseId, history);
  const completedCount = item.sets.filter(s => s.done).length;
  const allDone = item.sets.length > 0 && completedCount === item.sets.length;
  const lastEntry = (history[item.exerciseId] || []).slice(-1)[0];

  const updateSet = (i, newSet) => {
    const sets = [...item.sets];
    const wasComplete = sets[i].done;
    sets[i] = newSet;
    onUpdate({ ...item, sets });
  };
  const toggleSet = (i) => {
    const sets = [...item.sets];
    sets[i] = { ...sets[i], done: !sets[i].done };
    onUpdate({ ...item, sets });
    if (!item.sets[i].done) onStartRest(REST_SECONDS);
  };
  const removeSet = (i) => onUpdate({ ...item, sets: item.sets.filter((_, idx) => idx !== i) });
  const addSet = () => onUpdate({ ...item, sets: [...item.sets, { weight: targets.current || 0, reps: targets.suggestedReps, done: false }] });

  return (
    <Card style={{ marginBottom: 12, padding: 0, overflow: "hidden" }}>
      <div onClick={onToggleExpand} style={{ padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", gap: 10 }}>
        <img src={ex.image || undefined} alt="" loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
          style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 16, color: C.text }}>{ex.name}</span>
            {allDone && <Check size={14} color={C.green} />}
          </div>
          <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>
            Target: {ex.primary} · {item.sets.length} × {repTargetFor(ex)}
            {lastEntry && ` · Last: ${formatLoad(ex, Math.max(...lastEntry.sets.map(s => s.weight || 0)))} × ${lastEntry.sets.slice(-1)[0]?.reps ?? "—"}`}
          </div>
        </div>
        <ChevronDown size={18} color={C.textDim} style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </div>

      {expanded && (
        <div style={{ padding: "0 14px 14px" }}>
          <TargetLadder targets={targets} ex={ex} />

          {!item.warmupDone ? (
            <div style={{ marginTop: 12, padding: 10, background: C.bg2, borderRadius: 10 }}>
              <div style={{ fontSize: 13, color: C.text, marginBottom: 4 }}>Warm-Up Set · 10 reps</div>
              <WarmupRating value={item.warmupRating} onChange={(v) => onUpdate({ ...item, warmupRating: v, warmupDone: true })} />
            </div>
          ) : (
            <div style={{ fontSize: 12, color: C.textDim, marginTop: 10 }}>
              Warm-up rated {item.warmupRating}/9{item.warmupRating < 5 ? " — next session: increase warm-up weight" : ""}
            </div>
          )}

          <div style={{ marginTop: 10 }}>
            {item.sets.map((s, i) => (
              <SetRow key={i} set={s} idx={i} bodyweightPlus={bodyweightPlus} onChange={(ns) => updateSet(i, ns)} onToggle={() => toggleSet(i)} onRemove={() => removeSet(i)} />
            ))}
          </div>
          <button onClick={addSet} style={{
            marginTop: 8, width: "100%", padding: "8px 0", borderRadius: 8, border: `1px dashed ${C.cardBorder}`,
            background: "transparent", color: C.textDim, fontSize: 13, cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}><Plus size={14} /> Add Set</button>
        </div>
      )}
    </Card>
  );
}

function WorkoutScreen({ state, session, setSession, onEndSession, onStartRest }) {
  if (!session) {
    return (
      <div style={{ padding: 60, textAlign: "center", color: C.textDim }}>
        No active workout. Start one from Home.
      </div>
    );
  }
  const totalSets = session.exercises.reduce((a, e) => a + e.sets.length, 0);
  const doneSets = session.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  const bodyweight = latestBodyweight(state);
  const totalVolume = Math.round(session.exercises.reduce((a, e) => {
    const ex = EX_BY_ID[e.exerciseId];
    return a + e.sets.reduce((s2, s) => s2 + (s.done ? effectiveWeight(ex, s.weight, bodyweight) * s.reps : 0), 0);
  }, 0));
  const elapsedMin = Math.round((Date.now() - session.startTime) / 60000);

  const updateExercise = (idx, newItem) => {
    const exercises = [...session.exercises];
    exercises[idx] = newItem;
    setSession({ ...session, exercises });
  };
  const toggleExpand = (idx) => {
    const exercises = session.exercises.map((e, i) => i === idx ? { ...e, expanded: !e.expanded } : e);
    setSession({ ...session, exercises });
  };

  return (
    <div style={{ padding: "20px 16px 110px" }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.textDim, letterSpacing: 1 }}>{session.day.toUpperCase()}</div>
      <div style={{ display: "flex", gap: 16, marginTop: 6, marginBottom: 18 }}>
        <Stat label="Duration" value={`${elapsedMin} min`} />
        <Stat label="Total Volume" value={`${totalVolume.toLocaleString()}kg`} />
        <Stat label="Total Sets" value={`${doneSets}/${totalSets}`} />
      </div>

      {session.exercises.map((item, i) => (
        <ExerciseCard key={item.exerciseId} item={item} history={state.history}
          expanded={item.expanded} onToggleExpand={() => toggleExpand(i)}
          onUpdate={(ni) => updateExercise(i, ni)} onStartRest={onStartRest} />
      ))}

      <button onClick={onEndSession} style={{
        width: "100%", padding: 16, marginTop: 8, borderRadius: 14, border: `1px solid ${C.red}`,
        background: "transparent", color: C.red, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 15, cursor: "pointer",
      }}>END SESSION</button>
    </div>
  );
}
function Stat({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: C.textFaint, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontFamily: FONT_MONO, fontSize: 15, color: C.text, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

/* ============================== SPLIT SCREEN ============================== */
function SplitScreen({ program, onAddExercise, onRemoveExercise, onMoveExercise, onResetProgram, onOpenExercise }) {
  const [openDay, setOpenDay] = useState(null);   // tap — read-only
  const [editDay, setEditDay] = useState(null);   // long-press — add/remove
  const [showPicker, setShowPicker] = useState(false);

  if (editDay) {
    const ids = program[editDay];
    return (
      <div style={{ padding: "20px 16px 100px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <button onClick={() => setEditDay(null)} style={{
            background: "none", border: "none", color: C.textDim, cursor: "pointer",
            display: "flex", alignItems: "center", padding: 4, marginLeft: -4,
          }}><ChevronLeft size={22} /></button>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: C.text }}>{editDay}</div>
        </div>
        <div style={{ fontSize: 11, color: C.green, marginBottom: 16, marginLeft: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>Editing</div>

        {ids.length === 0 && (
          <div style={{ textAlign: "center", color: C.textFaint, padding: "30px 0", fontSize: 13 }}>
            No exercises in this day yet. Add some below.
          </div>
        )}

        {ids.map((id, i) => {
          const ex = EX_BY_ID[id];
          return (
            <Card key={id} style={{ marginBottom: 10, padding: 10, display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, flexShrink: 0 }}>
                <button onClick={() => onMoveExercise(editDay, i, -1)} disabled={i === 0} style={{
                  background: "none", border: "none", cursor: i === 0 ? "default" : "pointer",
                  color: i === 0 ? C.textFaint : C.textDim, opacity: i === 0 ? 0.3 : 1, padding: 2,
                }}><ChevronUp size={14} /></button>
                <button onClick={() => onMoveExercise(editDay, i, 1)} disabled={i === ids.length - 1} style={{
                  background: "none", border: "none", cursor: i === ids.length - 1 ? "default" : "pointer",
                  color: i === ids.length - 1 ? C.textFaint : C.textDim, opacity: i === ids.length - 1 ? 0.3 : 1, padding: 2,
                }}><ChevronDown size={14} /></button>
              </div>
              <div onClick={() => onOpenExercise(id)} style={{ flex: 1, minWidth: 0, display: "flex", gap: 12, alignItems: "center", cursor: "pointer" }}>
                <img src={ex.image || undefined} alt={ex.name} loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
                  style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 15, color: C.text }}>{ex.name}</div>
                  <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{ex.primary}{ex.secondary.length ? ` · ${ex.secondary.join(", ")}` : ""}</div>
                </div>
              </div>
              <TierBadge tier={ex.tier} />
              <button onClick={() => onRemoveExercise(editDay, id)} style={{
                background: "none", border: "none", color: C.textFaint, cursor: "pointer", flexShrink: 0, padding: 4,
              }}><X size={16} /></button>
            </Card>
          );
        })}

        <button onClick={() => setShowPicker(true)} style={{
          marginTop: 4, width: "100%", padding: "12px 0", borderRadius: 10, border: `1px dashed ${C.cardBorder}`,
          background: "transparent", color: C.textDim, fontSize: 13, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}><Plus size={15} /> Add Exercise</button>

        {showPicker && (
          <ExercisePicker existingIds={ids} onAdd={(id) => onAddExercise(editDay, id)} onClose={() => setShowPicker(false)} />
        )}
      </div>
    );
  }

  if (openDay) {
    const ids = program[openDay];
    return (
      <div style={{ padding: "20px 16px 100px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <button onClick={() => setOpenDay(null)} style={{
            background: "none", border: "none", color: C.textDim, cursor: "pointer",
            display: "flex", alignItems: "center", padding: 4, marginLeft: -4,
          }}><ChevronLeft size={22} /></button>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: C.text }}>{openDay}</div>
        </div>

        {ids.length === 0 && (
          <div style={{ textAlign: "center", color: C.textFaint, padding: "30px 0", fontSize: 13 }}>
            No exercises in this day. Press and hold it from the Split list to add some.
          </div>
        )}

        {ids.map(id => {
          const ex = EX_BY_ID[id];
          return (
            <Card key={id} onClick={() => onOpenExercise(id)} style={{ marginBottom: 10, cursor: "pointer", display: "flex", gap: 12, alignItems: "center", padding: 10 }}>
              <img src={ex.image || undefined} alt={ex.name} loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
                style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 15, color: C.text }}>{ex.name}</div>
                <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{ex.primary}{ex.secondary.length ? ` · ${ex.secondary.join(", ")}` : ""}</div>
              </div>
              <TierBadge tier={ex.tier} />
            </Card>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ padding: "20px 16px 100px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: C.text }}>Split</div>
        <button onClick={() => { if (window.confirm("Reset every day back to the default split? This clears any exercises you've added or removed.")) onResetProgram(); }}
          style={{ background: "none", border: "none", color: C.textFaint, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>
          Reset to default
        </button>
      </div>
      <div style={{ fontSize: 12, color: C.textFaint, marginBottom: 14 }}>Tap a day to view it. Press and hold to add or remove exercises.</div>
      {DAY_ORDER.map(day => (
        <SplitDayCard key={day} day={day} program={program} onTap={() => setOpenDay(day)} onHold={() => setEditDay(day)} />
      ))}
    </div>
  );
}

function SplitDayCard({ day, program, onTap, onHold }) {
  const pressHandlers = useLongPress(onHold, onTap);
  return (
    <Card {...pressHandlers} style={{
      marginBottom: 10, cursor: "pointer", display: "flex", gap: 12, alignItems: "center", padding: 10, userSelect: "none",
    }}>
      <img src={EX_BY_ID[program[day][0]]?.image || undefined} alt="" loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
        style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 17, color: C.text }}>{day}</div>
        <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{program[day].length} exercises</div>
      </div>
      <ChevronRight size={18} color={C.textDim} />
    </Card>
  );
}

function ExercisePicker({ existingIds, onAdd, onClose }) {
  const [cat, setCat] = useState("Chest");
  const list = EX.filter(e => e.category === cat);
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 50,
      display: "flex", alignItems: "flex-end",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.bg2, borderRadius: "20px 20px 0 0", width: "100%", maxHeight: "80vh", overflowY: "auto", padding: 20,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: C.text }}>Add Exercise</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer" }}><X size={20} /></button>
        </div>

        <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14, paddingBottom: 4 }}>
          {CATEGORIES.map(c => (
            <button key={c} onClick={() => setCat(c)} style={{
              padding: "7px 14px", borderRadius: 999, border: `1px solid ${cat === c ? C.green : C.cardBorder}`,
              background: cat === c ? C.greenDim : "transparent", color: cat === c ? C.green : C.textDim,
              fontSize: 13, whiteSpace: "nowrap", cursor: "pointer", flexShrink: 0,
            }}>{c}</button>
          ))}
        </div>

        {list.map(ex => {
          const added = existingIds.includes(ex.id);
          return (
            <div key={ex.id} style={{
              display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${C.cardBorder}`,
            }}>
              <img src={ex.image || undefined} alt={ex.name} loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
                style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", background: C.card, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, color: C.text }}>{ex.name}</div>
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 1 }}>{ex.primary}</div>
              </div>
              <TierBadge tier={ex.tier} />
              <button onClick={() => !added && onAdd(ex.id)} disabled={added} style={{
                width: 30, height: 30, borderRadius: 8, border: `1px solid ${added ? C.green : C.cardBorder}`,
                background: added ? C.greenDim : "transparent", color: added ? C.green : C.textDim,
                display: "flex", alignItems: "center", justifyContent: "center", cursor: added ? "default" : "pointer", flexShrink: 0,
              }}>{added ? <Check size={15} /> : <Plus size={15} />}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================== LIBRARY SCREEN ============================== */
function LibraryScreen({ onOpenExercise }) {
  const [cat, setCat] = useState("Chest");
  const list = EX.filter(e => e.category === cat);
  return (
    <div style={{ padding: "20px 16px 100px" }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: C.text, marginBottom: 14 }}>Library</div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 16, paddingBottom: 4 }}>
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setCat(c)} style={{
            padding: "7px 14px", borderRadius: 999, border: `1px solid ${cat === c ? C.green : C.cardBorder}`,
            background: cat === c ? C.greenDim : "transparent", color: cat === c ? C.green : C.textDim,
            fontSize: 13, whiteSpace: "nowrap", cursor: "pointer", flexShrink: 0,
          }}>{c}</button>
        ))}
      </div>
      {list.map(ex => (
        <Card key={ex.id} onClick={() => onOpenExercise(ex.id)} style={{ marginBottom: 10, cursor: "pointer", display: "flex", gap: 12, alignItems: "center", padding: 10 }}>
          <img src={ex.image || undefined} alt={ex.name} loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
            style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 15, color: C.text }}>{ex.name}</div>
            <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{ex.primary}{ex.secondary.length ? ` · ${ex.secondary.join(", ")}` : ""}</div>
          </div>
          <TierBadge tier={ex.tier} />
        </Card>
      ))}
    </div>
  );
}

function ExerciseDetail({ exerciseId, history, onClose, onOpen }) {
  const ex = EX_BY_ID[exerciseId];
  if (!ex) return null;
  const hist = history[exerciseId] || [];
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 50,
      display: "flex", alignItems: "flex-end",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.bg2, borderRadius: "20px 20px 0 0", width: "100%", maxHeight: "88vh", overflowY: "auto", padding: 20,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: C.text }}>{ex.name}</div>
            <div style={{ marginTop: 6 }}><TierBadge tier={ex.tier} /></div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer" }}><X size={22} /></button>
        </div>

        <img src={ex.image || undefined} alt={ex.name} onError={(e) => { e.target.style.display = "none"; }}
          style={{ width: "100%", height: 200, objectFit: "cover", borderRadius: 12, background: C.bg2, marginTop: 12 }} />
        {ex.image && <div style={{ fontSize: 10, color: C.textFaint, marginTop: 4, marginBottom: 6 }}>Photo: free-exercise-db (public domain)</div>}

        <BodyMap primary={ex.primary} secondary={ex.secondary} />

        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 4 }}>Primary: {ex.primary} · {setsFor(ex)} sets × {repTargetFor(ex)} reps{isBodyweightPlus(ex) ? " · bodyweight + added load" : ""}</div>
        {ex.secondary.length > 0 && <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Secondary: {ex.secondary.join(", ")}</div>}

        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 6 }}>Form Guide</div>
        <div style={{ fontSize: 13, color: C.textDim, lineHeight: 1.5, marginBottom: 16 }}>{ex.form}</div>

        {hist.length > 0 && (
          <>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 6 }}>Recent Top Set</div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.green, marginBottom: 16 }}>
              {`${formatLoad(ex, Math.max(...hist.slice(-1)[0].sets.map(s => s.weight || 0)))} × ${Math.max(...hist.slice(-1)[0].sets.map(s => s.reps || 0))} on ${shortDate(hist.slice(-1)[0].date)}`}
            </div>
          </>
        )}

        {ex.alts.length > 0 && (
          <>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 8 }}>Alternative Exercises</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
              {ex.alts.map(aid => {
                const alt = EX_BY_ID[aid];
                if (!alt) return null;
                return (
                  <div key={aid} onClick={() => onOpen(aid)} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "10px 12px", background: C.card, borderRadius: 10, cursor: "pointer",
                  }}>
                    <span style={{ fontSize: 14, color: C.text }}>{alt.name}</span>
                    <TierBadge tier={alt.tier} />
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================== HISTORY SCREEN ============================== */
function HistoryScreen({ state }) {
  const withData = EX.filter(e => state.history[e.id]?.length);
  const [selected, setSelected] = useState(withData[0]?.id || EX[0].id);
  const hist = state.history[selected] || [];
  const selEx = EX_BY_ID[selected];
  const bodyweightPlus = isBodyweightPlus(selEx);
  const bodyweight = latestBodyweight(state);
  // Old reps-only logs (before bodyweight-plus) have no added load anywhere —
  // chart reps for those so the history still shows progress.
  const repsOnly = bodyweightPlus && hist.length > 0 && hist.every(h => h.sets.every(s => !s.weight));
  const chartData = hist.map(h => ({
    date: shortDate(h.date),
    weight: Math.max(...h.sets.map(s => s.weight || 0)),
    reps: Math.max(...h.sets.map(s => s.reps || 0)),
    volume: Math.round(h.sets.reduce((a, s) => a + effectiveWeight(selEx, s.weight, bodyweight) * s.reps, 0)),
  }));

  return (
    <div style={{ padding: "20px 16px 100px" }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: C.text, marginBottom: 14 }}>Exercise History</div>
      <select value={selected} onChange={e => setSelected(e.target.value)} style={{
        width: "100%", padding: "10px 12px", borderRadius: 10, background: C.card, border: `1px solid ${C.cardBorder}`,
        color: C.text, fontFamily: FONT_BODY, fontSize: 14, marginBottom: 18,
      }}>
        {EX.map(e => <option key={e.id} value={e.id}>{e.name}{state.history[e.id]?.length ? "" : " (no data)"}</option>)}
      </select>

      {chartData.length === 0 ? (
        <div style={{ textAlign: "center", color: C.textFaint, padding: 40, fontSize: 13 }}>
          No logged sets yet for this exercise. Complete a workout to see progress here.
        </div>
      ) : repsOnly ? (
        <Card>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Reps (top set)</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={chartData}>
              <CartesianGrid stroke={C.cardBorder} strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke={C.textFaint} fontSize={11} />
              <YAxis stroke={C.textFaint} fontSize={11} width={30} />
              <Tooltip contentStyle={{ background: C.bg2, border: `1px solid ${C.cardBorder}`, borderRadius: 8 }} labelStyle={{ color: C.text }} />
              <Line type="monotone" dataKey="reps" stroke={C.green} strokeWidth={2} dot={{ r: 3, fill: C.green }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      ) : (
        <>
          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>{bodyweightPlus ? "Added load (top set, kg)" : "Strength (top set, kg)"}</div>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chartData}>
                <CartesianGrid stroke={C.cardBorder} strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke={C.textFaint} fontSize={11} />
                <YAxis stroke={C.textFaint} fontSize={11} width={30} />
                <Tooltip contentStyle={{ background: C.bg2, border: `1px solid ${C.cardBorder}`, borderRadius: 8 }} labelStyle={{ color: C.text }} />
                <Line type="monotone" dataKey="weight" stroke={C.green} strokeWidth={2} dot={{ r: 3, fill: C.green }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Volume (kg lifted)</div>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chartData}>
                <CartesianGrid stroke={C.cardBorder} strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke={C.textFaint} fontSize={11} />
                <YAxis stroke={C.textFaint} fontSize={11} width={40} />
                <Tooltip contentStyle={{ background: C.bg2, border: `1px solid ${C.cardBorder}`, borderRadius: 8 }} labelStyle={{ color: C.text }} />
                <Line type="monotone" dataKey="volume" stroke={C.yellow} strokeWidth={2} dot={{ r: 3, fill: C.yellow }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </>
      )}
    </div>
  );
}

/* ============================== PROFILE SCREEN ============================== */
function ProfileScreen({ user, onLogout, state, onLogWeight, onDeleteBodyweightLog, onOpenSession, onDeleteSession, onAddManualSession, onResetAllData }) {
  const [weight, setWeight] = useState("");
  const chartData = state.bodyweightLogs.map(l => ({ date: shortDate(l.date), weight: l.weight }));

  const [manualDay, setManualDay] = useState(DAY_ORDER[0]);
  const [manualDate, setManualDate] = useState(todayISO());
  const [manualMinutes, setManualMinutes] = useState("60");
  const [manualVolume, setManualVolume] = useState("");

  const submitManual = () => {
    onAddManualSession(manualDay, manualDate, parseFloat(manualMinutes) || 0, parseFloat(manualVolume) || 0);
    setManualVolume("");
  };

  return (
    <div style={{ padding: "20px 16px 100px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <img src={logo} alt="Corazon" style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, color: C.textFaint, textTransform: "uppercase", letterSpacing: 1 }}>Signed in as</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 700, color: C.text }}>{user?.username ?? "—"}</div>
        </div>
        {onLogout && (
          <button onClick={() => { if (window.confirm("Log out of Corazon?")) onLogout(); }} style={{
            padding: "8px 14px", borderRadius: 10, border: `1px solid ${C.cardBorder}`, background: "transparent",
            color: C.textDim, fontSize: 13, cursor: "pointer", flexShrink: 0,
          }}>Log out</button>
        )}
      </div>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 13, color: C.textDim, marginBottom: 10 }}>Log Bodyweight</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="number" value={weight} onChange={e => setWeight(e.target.value)} onFocus={e => e.target.select()} placeholder="kg" style={inputStyle} />
          <button onClick={() => { if (weight) { onLogWeight(parseFloat(weight)); setWeight(""); } }} style={{
            padding: "8px 16px", borderRadius: 8, border: "none", background: C.green, color: "#08120C",
            fontWeight: 700, cursor: "pointer", fontSize: 13,
          }}>Log</button>
        </div>
      </Card>

      {chartData.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Weight Progression</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={chartData}>
              <CartesianGrid stroke={C.cardBorder} strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke={C.textFaint} fontSize={11} />
              <YAxis stroke={C.textFaint} fontSize={11} width={30} domain={["auto", "auto"]} />
              <Tooltip contentStyle={{ background: C.bg2, border: `1px solid ${C.cardBorder}`, borderRadius: 8 }} labelStyle={{ color: C.text }} />
              <Line type="monotone" dataKey="weight" stroke={C.green} strokeWidth={2} dot={{ r: 3, fill: C.green }} />
            </LineChart>
          </ResponsiveContainer>

          <div style={{ marginTop: 12, borderTop: `1px solid ${C.cardBorder}`, paddingTop: 8 }}>
            {[...state.bodyweightLogs].reverse().slice(0, 8).map((l, i) => {
              const idx = state.bodyweightLogs.length - 1 - i; // real index into the unreversed array
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0" }}>
                  <span style={{ fontSize: 12, color: C.textDim }}>{shortDate(l.date)}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.text }}>{fmt1(l.weight)}kg</span>
                    <button onClick={() => onDeleteBodyweightLog(idx)} style={{ background: "none", border: "none", color: C.textFaint, cursor: "pointer", padding: 2 }}>
                      <X size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 13, color: C.textDim, marginBottom: 10 }}>Log a Past Workout</div>
        <div style={{ fontSize: 11, color: C.textFaint, marginBottom: 10 }}>For sessions you did before tracking them here — counts toward streak, hours, and volume, but won't have individual sets to review.</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <select value={manualDay} onChange={e => setManualDay(e.target.value)} style={{ ...inputStyle, flex: 1 }}>
            {DAY_ORDER.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <input type="date" value={manualDate} max={todayISO()} onChange={e => setManualDate(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input type="number" value={manualMinutes} onChange={e => setManualMinutes(e.target.value)} onFocus={e => e.target.select()} placeholder="minutes" style={{ ...inputStyle, flex: 1 }} />
          <input type="number" value={manualVolume} onChange={e => setManualVolume(e.target.value)} onFocus={e => e.target.select()} placeholder="volume kg (optional)" style={{ ...inputStyle, flex: 1 }} />
        </div>
        <button onClick={submitManual} style={{
          width: "100%", padding: "10px 0", borderRadius: 8, border: "none", background: C.green, color: "#08120C",
          fontWeight: 700, cursor: "pointer", fontSize: 13,
        }}>Add Log</button>
      </Card>

      <Card>
        <div style={{ fontSize: 13, color: C.textDim, marginBottom: 10 }}>Session History</div>
        {state.sessions.length === 0 && <div style={{ fontSize: 13, color: C.textFaint }}>No completed sessions yet.</div>}
        {[...state.sessions].reverse().slice(0, 20).map(s => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderTop: `1px solid ${C.cardBorder}`, gap: 8 }}>
            <div onClick={() => onOpenSession(s)} style={{ flex: 1, minWidth: 0, cursor: "pointer" }}>
              <div style={{ fontSize: 13, color: C.text }}>{s.day}</div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.textDim }}>{shortDate(s.date)} · {s.totalVolume.toLocaleString()}kg · {mmss(s.durationSec)}</div>
            </div>
            <button onClick={() => { if (window.confirm(`Delete this ${s.day} log from ${shortDate(s.date)}? This also removes any strength history it recorded.`)) onDeleteSession(s.id); }}
              style={{ background: "none", border: "none", color: C.textFaint, cursor: "pointer", flexShrink: 0, padding: 4 }}>
              <X size={15} />
            </button>
          </div>
        ))}
      </Card>

      <div style={{ marginTop: 16, fontSize: 11, color: C.textFaint, lineHeight: 1.5 }}>
        Progress photos need native device storage, which isn't available in this in-chat preview —
        that piece plugs in once this is wired to Supabase Storage.
      </div>

      <Card style={{ marginTop: 14, border: `1px solid ${C.red}55` }}>
        <div style={{ fontSize: 13, color: C.red, marginBottom: 6, fontWeight: 700 }}>Danger Zone</div>
        <div style={{ fontSize: 11, color: C.textFaint, marginBottom: 10 }}>Wipes everything — bodyweight, history, sessions, macros, split customizations. Cannot be undone.</div>
        <button onClick={() => { if (window.confirm("Reset ALL app data? This deletes everything and cannot be undone.")) onResetAllData(); }} style={{
          width: "100%", padding: "10px 0", borderRadius: 8, border: `1px solid ${C.red}`, background: "transparent",
          color: C.red, fontWeight: 700, cursor: "pointer", fontSize: 13,
        }}>Reset All Data</button>
      </Card>
    </div>
  );
}

/* ============================== SESSION DETAIL (review a logged workout) ============================== */
function SessionDetail({ session, onClose, onDelete }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 55,
      display: "flex", alignItems: "flex-end",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.bg2, borderRadius: "20px 20px 0 0", width: "100%", maxHeight: "85vh", overflowY: "auto", padding: 20,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          <div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: C.text }}>{session.day}</div>
            <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{shortDate(session.date)} · {mmss(session.durationSec)} · {session.totalVolume.toLocaleString()}kg</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer" }}><X size={22} /></button>
        </div>

        <div style={{ marginTop: 16 }}>
          {(!session.loggedExercises || session.loggedExercises.length === 0) && (
            <div style={{ fontSize: 13, color: C.textFaint, padding: "12px 0" }}>No sets were logged in this session.</div>
          )}
          {(session.loggedExercises || []).map((item, i) => {
            const ex = EX_BY_ID[item.exerciseId];
            if (!ex) return null;
            return (
              <div key={i} style={{ marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid ${C.cardBorder}` }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
                  <img src={ex.image || undefined} alt="" loading="lazy" onError={(e) => { e.target.style.display = "none"; }}
                    style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover", background: C.bg2, flexShrink: 0 }} />
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 14, color: C.text }}>{ex.name}</div>
                </div>
                {item.sets.map((set, j) => (
                  <div key={j} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: C.textDim, padding: "3px 0 3px 50px" }}>
                    <span>Set {j + 1}</span>
                    <span style={{ fontFamily: FONT_MONO, color: C.text }}>
                      {`${formatLoad(ex, set.weight)} × ${set.reps}`}
                    </span>
                  </div>
                ))}
                {item.warmupRating != null && (
                  <div style={{ fontSize: 11, color: C.textFaint, padding: "3px 0 0 50px" }}>Warm-up rated {item.warmupRating}/9</div>
                )}
              </div>
            );
          })}
        </div>

        <button onClick={() => { if (window.confirm(`Delete this ${session.day} log? This also removes any strength history it recorded.`)) { onDelete(session.id); onClose(); } }}
          style={{
            marginTop: 4, width: "100%", padding: "12px 0", borderRadius: 10, border: `1px solid ${C.red}55`,
            background: "transparent", color: C.red, fontSize: 13, cursor: "pointer", fontWeight: 600,
          }}>Delete this log</button>
      </div>
    </div>
  );
}

/* ============================== WEEK ACHIEVEMENT ============================== */
// Shown when a finished session completes the 5th training day of the week.
// Streaks restart at week 1 after a missed week, but the best run is always shown.
function AchievementModal({ week, best, isRecord, onClose }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: C.bg, zIndex: 80, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center",
    }}>
      <Heart size={56} color={C.heart} fill={C.heart} />
      <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.textDim, letterSpacing: 2, marginTop: 24 }}>ACHIEVEMENT UNLOCKED</div>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 40, fontWeight: 700, color: C.green, marginTop: 8, lineHeight: 1.05 }}>
        WEEK {week}<br />COMPLETE
      </div>
      <div style={{ fontSize: 15, color: C.text, marginTop: 16 }}>
        Well done — {WEEKLY_TARGET} sessions this week{week > 1 ? `, ${week} weeks in a row` : ""}.
      </div>
      <div style={{ fontSize: 13, color: C.textDim, marginTop: 8 }}>
        {isRecord
          ? (week > 1 ? "New personal best streak." : "First week down. Keep it going.")
          : `Your best is ${best} weeks — ${best - week + 1} more to beat it.`}
      </div>
      <button onClick={onClose} style={{
        marginTop: 36, padding: "14px 40px", borderRadius: 14, border: `1px solid ${C.green}`,
        background: "transparent", color: C.green, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 15, cursor: "pointer",
      }}>CONTINUE</button>
    </div>
  );
}

/* ============================== END SESSION MODAL ============================== */
function EndSessionModal({ allComplete, onContinue, onFinish }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: C.bg2, borderRadius: 18, padding: 22, maxWidth: 320, width: "100%", textAlign: "center" }}>
        {allComplete ? (
          <>
            <Flame size={32} color={C.green} style={{ marginBottom: 8 }} />
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: C.text }}>Great session.</div>
            <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, marginBottom: 18 }}>Workout completed.</div>
            <button onClick={onFinish} style={primaryBtnStyle}>Done</button>
          </>
        ) : (
          <>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: C.text }}>Oops.</div>
            <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, marginBottom: 18 }}>You still have unfinished exercises. Are you sure you want to finish?</div>
            <button onClick={onContinue} style={{ ...primaryBtnStyle, marginBottom: 10 }}>Continue Workout</button>
            <button onClick={onFinish} style={{ ...primaryBtnStyle, background: "transparent", border: `1px solid ${C.cardBorder}`, color: C.textDim }}>I'm Done</button>
          </>
        )}
      </div>
    </div>
  );
}
const primaryBtnStyle = {
  width: "100%", padding: "12px 0", borderRadius: 10, border: "none",
  background: C.green, color: "#08120C", fontWeight: 700, fontSize: 14, cursor: "pointer",
};

/* ============================== REST TIMER (floating, global) ============================== */
function RestTimer({ seconds, onAdd, onCancel }) {
  if (seconds == null) return null;
  return (
    <div style={{
      position: "absolute", bottom: 84, right: 16, zIndex: 40, pointerEvents: "auto",
      background: C.card, border: `1px solid ${C.green}`, borderRadius: 999,
      padding: "8px 14px", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
    }}>
      <TimerIcon size={16} color={C.green} />
      <span style={{ fontFamily: FONT_MONO, fontSize: 15, color: C.green, fontWeight: 700 }}>{mmss(Math.max(seconds, 0))}</span>
      <button onClick={onAdd} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer", fontSize: 12 }}>+15s</button>
      <button onClick={onCancel} style={{ background: "none", border: "none", color: C.textFaint, cursor: "pointer" }}><X size={14} /></button>
    </div>
  );
}

/* ============================== BOTTOM NAV ============================== */
function BottomNav({ tab, setTab }) {
  const items = [
    { id: "home", icon: Home, label: "Home" },
    { id: "workout", icon: Dumbbell, label: "Workout" },
    { id: "library", icon: LibraryIcon, label: "Library" },
    { id: "split", icon: CalendarDays, label: "Split" },
    { id: "history", icon: HistoryIcon, label: "History" },
    { id: "profile", icon: User, label: "Profile" },
  ];
  return (
    <div style={{
      position: "absolute", bottom: 12, left: 12, right: 12, height: 62, background: C.card,
      border: `1px solid ${C.cardBorder}`, borderRadius: 20, display: "flex", zIndex: 30, pointerEvents: "auto",
      boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
    }}>
      {items.map(it => {
        const Icon = it.icon;
        const active = tab === it.id;
        return (
          <button key={it.id} onClick={() => setTab(it.id)} style={{
            flex: 1, background: "none", border: "none", display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer", position: "relative",
            color: active ? C.green : C.textFaint,
          }}>
            <Icon size={19} strokeWidth={active ? 2.4 : 1.7} fill={active && it.id === "home" ? C.green : "none"} />
            <span style={{ fontSize: 9, fontFamily: FONT_MONO, letterSpacing: 0.3, textTransform: "uppercase" }}>{it.label}</span>
            {active && <div style={{ position: "absolute", bottom: -1, width: 18, height: 2, borderRadius: 2, background: C.green }} />}
          </button>
        );
      })}
    </div>
  );
}

/* ============================== ROOT APP ============================== */
export default function GymAI({ user, onLogout }) {
  const [state, setState] = useState(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("home");
  const [session, setSession] = useState(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [reviewSession, setReviewSession] = useState(null);
  const [showFoodLog, setShowFoodLog] = useState(false);
  const [foodRefreshKey, setFoodRefreshKey] = useState(0);
  const [showEndModal, setShowEndModal] = useState(false);
  const [restSeconds, setRestSeconds] = useState(null);
  const [achievement, setAchievement] = useState(null);
  const restRef = useRef(null);
  const wakeLockRef = useRef(null);

  useEffect(() => { loadState().then(s => { setState(s); setLoaded(true); }); }, []);
  useEffect(() => { if (loaded) saveState(state); }, [state, loaded]);

  // Resume whatever workout was mid-flight if the tab got reloaded (screen lock, low memory, etc.)
  // — recovers the data but no longer force-switches the tab, so the app still opens on Home.
  useEffect(() => {
    loadSession().then(s => {
      if (s) setSession(s);
      setSessionLoaded(true);
    });
  }, []);
  useEffect(() => { if (sessionLoaded) saveSession(session); }, [session, sessionLoaded]);

  // Keep the screen from timing out mid-set — this is the main fix for lost workout data.
  // Falls back silently (and the session-persistence above still covers you) on browsers
  // that don't support the Wake Lock API, including older iOS Safari.
  useEffect(() => {
    async function acquire() {
      try {
        if (session && "wakeLock" in navigator) {
          wakeLockRef.current = await navigator.wakeLock.request("screen");
        }
      } catch (e) { /* not supported / denied — session persistence is the fallback */ }
    }
    if (session) acquire();
    else if (wakeLockRef.current) { wakeLockRef.current.release().catch(() => {}); wakeLockRef.current = null; }

    const onVisible = () => { if (document.visibilityState === "visible" && session) acquire(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [session]);

  useEffect(() => {
    if (restSeconds == null) return;
    if (restSeconds <= 0) {
      if (navigator.vibrate) navigator.vibrate(200);
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.frequency.value = 880;
        osc.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.2);
      } catch (e) {}
      setRestSeconds(null);
      return;
    }
    restRef.current = setTimeout(() => setRestSeconds(s => s - 1), 1000);
    return () => clearTimeout(restRef.current);
  }, [restSeconds]);

  const startWorkout = (day) => {
    const exerciseIds = state.program[day].filter(id => EX_BY_ID[id]);
    const exercises = exerciseIds.map(id => {
      const ex = EX_BY_ID[id];
      const targets = computeTargets(id, state.history);
      const w = targets.current ?? (ex.region === "lower" ? 40 : 20);
      const reps = targets.suggestedReps;
      return {
        exerciseId: id, expanded: false, warmupDone: false, warmupRating: null,
        sets: Array.from({ length: setsFor(ex) }, () => ({ weight: w, reps, done: false })),
      };
    });
    exercises[0].expanded = true;
    setSession({ day, startTime: Date.now(), exercises });
    setTab("workout");
  };

  const startRest = (secs) => setRestSeconds(secs);

  const finishSession = () => {
    const sessionId = Date.now();
    const durationSec = Math.round((Date.now() - session.startTime) / 1000);

    // Did this session complete the week? Compare the weekly streak before and after.
    const before = computeWeeklyStreak(state.sessions);
    const after = computeWeeklyStreak([...state.sessions, { date: new Date().toISOString() }]);
    if (before.thisWeek < WEEKLY_TARGET && after.thisWeek >= WEEKLY_TARGET) {
      setAchievement({ week: after.streak, best: before.best, isRecord: after.streak > before.best });
      if (navigator.vibrate) navigator.vibrate([40, 60, 40, 60, 120]);
    }

    setState(s => {
      const newHistory = { ...s.history };
      const loggedExercises = [];
      session.exercises.forEach(item => {
        const doneSets = item.sets.filter(x => x.done);
        if (doneSets.length === 0) return;
        const ex = EX_BY_ID[item.exerciseId];
        const targets = computeTargets(item.exerciseId, s.history);
        // Same rule for every exercise: the top set matched the target weight AND every
        // set hit this exercise's rep target. For bodyweight-plus, weight = added load.
        const topWeight = Math.max(...doneSets.map(x => x.weight || 0));
        const allHitReps = doneSets.every(x => x.reps >= repTargetFor(ex));
        const targetMet = targets.current == null ? allHitReps : (topWeight >= targets.current && allHitReps);
        const entry = {
          date: new Date().toISOString(),
          sets: doneSets.map(x => ({ weight: x.weight, reps: x.reps })),
          targetMet, warmupRating: item.warmupRating, sessionId,
        };
        newHistory[item.exerciseId] = [...(newHistory[item.exerciseId] || []), entry];
        loggedExercises.push({ exerciseId: item.exerciseId, warmupRating: item.warmupRating, sets: doneSets.map(x => ({ weight: x.weight, reps: x.reps })) });
      });

      const totalSets = loggedExercises.reduce((a, e) => a + e.sets.length, 0);
      const bodyweight = latestBodyweight(s);
      const totalVolume = Math.round(loggedExercises.reduce((a, e) => {
        const ex = EX_BY_ID[e.exerciseId];
        return a + e.sets.reduce((s2, x) => s2 + effectiveWeight(ex, x.weight, bodyweight) * x.reps, 0);
      }, 0));
      const dayIdx = DAY_ORDER.indexOf(session.day);

      return {
        ...s,
        history: newHistory,
        sessions: [...s.sessions, {
          id: sessionId, day: session.day, date: new Date().toISOString(), durationSec, totalVolume, totalSets,
          loggedExercises, prevDayIndex: s.lastDayIndex,
        }],
        lastDayIndex: dayIdx >= 0 ? dayIdx : s.lastDayIndex,
      };
    });

    setSession(null);
    setShowEndModal(false);
    setRestSeconds(null);
    setTab("home");
  };

  // Fully undoes a session log: removes it from the list, strips any history entries
  // it wrote (so it stops skewing progressive-overload targets), and — only if it was
  // the most recent session — rewinds the split pointer back to where it was before,
  // so "today's workout" reverts to what it actually should be.
  const deleteSession = (id) => setState(s => {
    const isLatest = s.sessions.length > 0 && s.sessions[s.sessions.length - 1].id === id;
    const deleted = s.sessions.find(sess => sess.id === id);
    const newHistory = {};
    for (const [exId, entries] of Object.entries(s.history)) {
      const filtered = entries.filter(e => e.sessionId !== id);
      if (filtered.length) newHistory[exId] = filtered;
    }
    return {
      ...s,
      sessions: s.sessions.filter(sess => sess.id !== id),
      history: newHistory,
      lastDayIndex: (isLatest && deleted && deleted.prevDayIndex != null) ? deleted.prevDayIndex : s.lastDayIndex,
    };
  });

  const handleEndSession = () => setShowEndModal(true);
  const allComplete = session ? session.exercises.every(e => e.sets.length > 0 && e.sets.every(s => s.done)) : false;

  // Full wipe — clears both storage keys and resets everything in memory. Used for
  // starting completely fresh (e.g. clearing out test data from development).
  const resetAllData = async () => {
    await window.storage.delete(STORAGE_KEY).catch(() => {});
    await window.storage.delete(SESSION_STORAGE_KEY).catch(() => {});
    setState(DEFAULT_STATE);
    setSession(null);
    setReviewSession(null);
    setDetailId(null);
    setTab("home");
  };

  // Backdates a completed workout without needing to have logged individual sets —
  // for entering real gym sessions that happened before you started using the app.
  const addManualSession = (day, dateISO, minutes, volume) => setState(s => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const dayIdx = DAY_ORDER.indexOf(day);
    return {
      ...s,
      sessions: [...s.sessions, {
        id, day, date: new Date(dateISO + "T12:00:00").toISOString(),
        durationSec: Math.round((minutes || 0) * 60), totalVolume: volume || 0, totalSets: 0,
        loggedExercises: [], prevDayIndex: s.lastDayIndex,
      }],
      lastDayIndex: dayIdx >= 0 ? dayIdx : s.lastDayIndex,
    };
  });

  const logWeight = (w) => setState(s => ({ ...s, bodyweightLogs: [...s.bodyweightLogs, { date: new Date().toISOString(), weight: w }] }));
  const deleteBodyweightLog = (idx) => setState(s => ({ ...s, bodyweightLogs: s.bodyweightLogs.filter((_, i) => i !== idx) }));

  const addExerciseToDay = (day, id) => setState(s => {
    if (s.program[day].includes(id)) return s;
    return { ...s, program: { ...s.program, [day]: [...s.program[day], id] } };
  });
  const removeExerciseFromDay = (day, id) => setState(s => ({
    ...s, program: { ...s.program, [day]: s.program[day].filter(x => x !== id) },
  }));
  const moveExerciseInDay = (day, index, direction) => setState(s => {
    const list = [...s.program[day]];
    const target = index + direction;
    if (target < 0 || target >= list.length) return s;
    [list[index], list[target]] = [list[target], list[index]];
    return { ...s, program: { ...s.program, [day]: list } };
  });
  const resetProgram = () => setState(s => ({ ...s, program: DEFAULT_PROGRAM, programVersion: PROGRAM_VERSION }));

  if (!loaded) {
    return <div style={{ background: C.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: C.textDim, fontFamily: FONT_BODY }}>Loading Corazon…</div>;
  }

  return (
    <div style={{
      background: C.bg, minHeight: "100vh", width: "100%", maxWidth: APP_MAX_WIDTH, margin: "0 auto", position: "relative",
      fontFamily: FONT_BODY, color: C.text, overflowX: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        html, body, #root { height: 100%; background: ${C.bg}; margin: 0; }
        body { overscroll-behavior-y: none; }
        input[type=number]::-webkit-inner-spin-button { opacity: 1; }
      `}</style>

      {tab === "split" && <SplitScreen program={state.program} onAddExercise={addExerciseToDay} onRemoveExercise={removeExerciseFromDay} onMoveExercise={moveExerciseInDay} onResetProgram={resetProgram} onOpenExercise={setDetailId} />}
      {tab === "home" && <HomeScreen state={state} activeSession={session} onResumeWorkout={() => setTab("workout")} onStartWorkout={startWorkout} onOpenFoodLog={() => setShowFoodLog(true)} foodRefreshKey={foodRefreshKey} onReviewSession={setReviewSession} />}
      {tab === "workout" && <WorkoutScreen state={state} session={session} setSession={setSession} onEndSession={handleEndSession} onStartRest={startRest} />}
      {tab === "library" && <LibraryScreen onOpenExercise={setDetailId} />}
      {tab === "history" && <HistoryScreen state={state} />}
      {tab === "profile" && <ProfileScreen user={user} onLogout={onLogout} state={state} onLogWeight={logWeight} onDeleteBodyweightLog={deleteBodyweightLog} onOpenSession={setReviewSession} onDeleteSession={deleteSession} onAddManualSession={addManualSession} onResetAllData={resetAllData} />}

      {detailId && <ExerciseDetail exerciseId={detailId} history={state.history} onClose={() => setDetailId(null)} onOpen={setDetailId} />}
      {reviewSession && <SessionDetail session={reviewSession} onClose={() => setReviewSession(null)} onDelete={deleteSession} />}
      {showFoodLog && <FoodLogSheet onClose={() => setShowFoodLog(false)} onChanged={() => setFoodRefreshKey(k => k + 1)} />}
      {achievement && <AchievementModal {...achievement} onClose={() => setAchievement(null)} />}
      {showEndModal && <EndSessionModal allComplete={allComplete} onContinue={() => setShowEndModal(false)} onFinish={finishSession} />}

      {/* Overlay tracks the same max-width column instead of the raw browser window,
          so the rest timer and bottom nav stay aligned with the app content on any screen size. */}
      <div style={{ position: "fixed", inset: 0, width: "100%", maxWidth: APP_MAX_WIDTH, margin: "0 auto", pointerEvents: "none" }}>
        <RestTimer seconds={restSeconds} onAdd={() => setRestSeconds(s => (s || 0) + 15)} onCancel={() => setRestSeconds(null)} />
        <BottomNav tab={tab} setTab={setTab} />
      </div>
    </div>
  );
}
