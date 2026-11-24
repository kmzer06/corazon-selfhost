// Corazon data + training logic (exercises, split, storage, progression, streaks).
// UI lives in App.jsx; nothing in here renders anything.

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

/* ============================== EXERCISE DATA ============================== */
const EX = [
  { id: "bench-press", name: "Barbell Bench Press - Medium Grip", category: "Chest", tier: "S", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts", "Triceps"],
    form: "Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position. From the starting position, breathe in and begin coming down slowly until the bar touches your middle chest. After a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it. Repeat the movement for the prescribed amount of repetitions. When you are done, place the bar back in the rack.",
    alts: ["machine-bench-press", "dumbbell-flyes", "cable-crossover", "dips-chest"] },
  { id: "incline-db-press", name: "Incline Dumbbell Press", category: "Chest", tier: "S+", region: "upper",
    primary: "Upper Chest", secondary: ["Front Delts", "Triceps"],
    form: "Lie back on an incline bench with a dumbbell in each hand atop your thighs. The palms of your hands will be facing each other. Then, using your thighs to help push the dumbbells up, lift the dumbbells one at a time so that you can hold them at shoulder width. Once you have the dumbbells raised to shoulder width, rotate your wrists forward so that the palms of your hands are facing away from you. This will be your starting position. Be sure to keep full control of the dumbbells at all times. Then breathe out and push the dumbbells up with your chest. Lock your arms at the top, hold for a second, and then start slowly lowering the weight. Tip Ideally, lowering the weights should take about twice as long as raising them. Repeat the movement for the prescribed amount of repetitions. When you are done, place the dumbbells back on your thighs and then on the floor. This is the safest manner to release the dumbbells.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "cable-crossover"] },
  { id: "machine-bench-press", name: "Machine Chest Press", category: "Chest", tier: "S+", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts", "Triceps"],
    form: "Sit down on the Chest Press Machine and select the weight. Step on the lever provided by the machine since it will help you to bring the handles forward so that you can grab the handles and fully extend the arms. Grab the handles with a palms-down grip and lift your elbows so that your upper arms are parallel to the floor to the sides of your torso. Tip: Your forearms will be pointing forward since you are grabbing the handles. Once you bring the handles forward and extend the arms you will be at the starting position. Now bring the handles back towards you as you breathe in. Push the handles away from you as you flex your pecs and you breathe out. Hold the contraction for a second before going back to the starting position. Repeat for the recommended amount of reps. When finished step on the lever again and slowly get the handles back to their original place.",
    alts: ["bench-press", "dumbbell-flyes", "cable-crossover", "dips-chest"] },
  { id: "dumbbell-flyes", name: "Machine Chest Fly", category: "Chest", tier: "A", region: "upper",
    primary: "Mid Chest", secondary: [],
    form: "Sit on the machine with your back flat on the pad. Take hold of the handles. Tip: Your upper arms should be positioned parallel to the floor; adjust the machine accordingly. This will be your starting position. Push the handles together slowly as you squeeze your chest in the middle. Breathe out during this part of the motion and hold the contraction for a second. Return back to the starting position slowly as you inhale until your chest muscles are fully stretched. Repeat for the recommended amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "cable-crossover", "dips-chest"] },
  { id: "cable-crossover", name: "Cable Crossover", category: "Chest", tier: "A", region: "upper",
    primary: "Mid Chest", secondary: ["Front Delts"],
    form: "To get yourself into the starting position, place the pulleys on a high position (above your head), select the resistance to be used and hold the pulleys in each hand. Step forward in front of an imaginary straight line between both pulleys while pulling your arms together in front of you. Your torso should have a small forward bend from the waist. This will be your starting position. With a slight bend on your elbows in order to prevent stress at the biceps tendon, extend your arms to the side (straight out at both sides) in a wide arc until you feel a stretch on your chest. Breathe in as you perform this portion of the movement. Tip: Keep in mind that throughout the movement, the arms and torso should remain stationary; the movement should only occur at the shoulder joint. Return your arms back to the starting position as you breathe out. Make sure to use the same arc of motion used to lower the weights. Hold for a second at the starting position and repeat the movement for the prescribed amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "dips-chest"] },
  { id: "low-cable-crossover", name: "Low-to-High Cable Fly", category: "Chest", tier: "S", region: "upper",
    primary: "Upper Chest", secondary: ["Front Delts"],
    form: "To move into the starting position, place the pulleys at the low position, select the resistance to be used and grasp a handle in each hand. Step forward, gaining tension in the pulleys. Your palms should be facing forward, hands below the waist, and your arms straight. This will be your starting position. With a slight bend in your arms, draw your hands upward and toward the midline of your body. Your hands should come together in front of your chest, palms facing up. Return your arms back to the starting position after a brief pause.",
    alts: ["incline-db-press", "cable-crossover", "dumbbell-flyes"] },
  { id: "dips-chest", name: "Dips (Chest)", category: "Chest", tier: "A", region: "upper", loadType: "bodyweight_plus",
    primary: "Mid Chest", secondary: ["Triceps", "Front Delts"],
    form: "For this exercise you will need access to parallel bars. To get yourself into the starting position, hold your body at arms length (arms locked) above the bars. While breathing in, lower yourself slowly with your torso leaning forward around 30 degrees or so and your elbows flared out slightly until you feel a slight stretch in the chest. Once you feel the stretch, use your chest to bring your body back to the starting position as you breathe out. Tip: Remember to squeeze the chest at the top of the movement for a second. Repeat the movement for the prescribed amount of repetitions.",
    alts: ["bench-press", "machine-bench-press", "dumbbell-flyes", "cable-crossover"] },
  { id: "wide-grip-pulldown", name: "Wide-Grip Lat Pulldown", category: "Back", tier: "S", region: "upper",
    primary: "Lats", secondary: ["Biceps", "Upper Back"],
    form: "Sit down on a pull-down machine with a wide bar attached to the top pulley. Make sure that you adjust the knee pad of the machine to fit your height. These pads will prevent your body from being raised by the resistance attached to the bar. Grab the bar with the palms facing forward using the prescribed grip. Note on grips: For a wide grip, your hands need to be spaced out at a distance wider than shoulder width. For a medium grip, your hands need to be spaced out at a distance equal to your shoulder width and for a close grip at a distance smaller than your shoulder width. As you have both arms extended in front of you holding the bar at the chosen grip width, bring your torso back around 30 degrees or so while creating a curvature on your lower back and sticking your chest out. This is your starting position. As you breathe out, bring the bar down until it touches your upper chest by drawing the shoulders and the upper arms down and back. Tip: Concentrate on squeezing the back muscles once you reach the full contracted position. The upper torso should remain stationary and only the arms should move. The forearms should do no other work except for holding the bar; therefore do not try to pull down the bar using the forearms. After a second at the contracted position squeezing your shoulder blades together, slowly raise the bar back to the starting position when your arms are fully extended and the lats are fully stretched. Inhale during this portion of the movement. Repeat this motion for the prescribed amount of repetitions.",
    alts: ["weighted-pull-ups", "seated-cable-rows", "bent-over-row", "tbar-row"] },
  { id: "weighted-pull-ups", name: "Pull-Up", category: "Back", tier: "S+", region: "upper", loadType: "bodyweight_plus",
    primary: "Lats", secondary: ["Biceps", "Upper Back"],
    form: "Attach a weight to a dip belt and secure it around your waist. Grab the pull-up bar with the palms of your hands facing forward. For a medium grip, your hands should be spaced at shoulder width. Both arms should be extended in front of you holding the bar at the chosen grip. You'll want to bring your torso back about 30 degrees while creating a curvature in your lower back and sticking your chest out. This will be your starting position. Now, exhale and pull your torso up until your head is above your hands. Concentrate on squeezing yourshoulder blades back and down as you reach the top contracted position. After a brief moment at the top contracted position, inhale and slowly lower your torso back to the starting position with your arms extended and your lats fully stretched.",
    alts: ["wide-grip-pulldown", "seated-cable-rows", "bent-over-row", "tbar-row"] },
  { id: "seated-cable-rows", name: "Seated Cable Row (Elbows Tucked)", category: "Back", tier: "S", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Biceps"],
    form: "For this exercise you will need access to a low pulley row machine with a V-bar. Note: The V-bar will enable you to have a neutral grip where the palms of your hands face each other. To get into the starting position, first sit down on the machine and place your feet on the front platform or crossbar provided making sure that your knees are slightly bent and not locked. Lean over as you keep the natural alignment of your back and grab the V-bar handles. With your arms extended pull back until your torso is at a 90-degree angle from your legs. Your back should be slightly arched and your chest should be sticking out. You should be feeling a nice stretch on your lats as you hold the bar in front of you. This is the starting position of the exercise. Keeping the torso stationary, pull the handles back towards your torso while keeping the arms close to it until you touch the abdominals. Breathe out as you perform that movement. At that point you should be squeezing your back muscles hard. Hold that contraction for a second and slowly go back to the original position while breathing in. Repeat for the recommended amount of repetitions.",
    alts: ["tbar-row", "wide-grip-pulldown", "weighted-pull-ups", "bent-over-row"] },
  { id: "bent-over-row", name: "Bent Over Barbell Row", category: "Back", tier: "S", region: "upper",
    primary: "Upper Back", secondary: ["Lats", "Biceps"],
    form: "Holding a barbell with a pronated grip (palms facing down), bend your knees slightly and bring your torso forward, by bending at the waist, while keeping the back straight until it is almost parallel to the floor. Tip: Make sure that you keep the head up. The barbell should hang directly in front of you as your arms hang perpendicular to the floor and your torso. This is your starting position. Now, while keeping the torso stationary, breathe out and lift the barbell to you. Keep the elbows close to the body and only use the forearms to hold the weight. At the top contracted position, squeeze the back muscles and hold for a brief pause. Then inhale and slowly lower the barbell back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["wide-grip-pulldown", "weighted-pull-ups", "seated-cable-rows", "tbar-row"] },
  { id: "tbar-row", name: "T-Bar Row with Handle", category: "Back", tier: "A", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Upper Back"],
    form: "Position a bar into a landmine or in a corner to keep it from moving. Load an appropriate weight onto your end. Stand over the bar, and position a Double D row handle around the bar next to the collar. Using your hips and legs, rise to a standing position. Assume a wide stance with your hips back and your chest up. Your arms should be extended. This will be your starting position. Pull the weight to your upper abdomen by retracting the shoulder blades and flexing the elbows. Do not jerk the weight or cheat during the movement. After a brief pause, return to the starting position.",
    alts: ["seated-cable-rows", "wide-grip-pulldown", "weighted-pull-ups", "bent-over-row"] },
  { id: "barbell-shoulder-press", name: "Barbell Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"],
    form: "Sit on a bench with back support in a squat rack. Position a barbell at a height that is just above your head. Grab the barbell with a pronated grip (palms facing forward). Once you pick up the barbell with the correct grip width, lift the bar up over your head by locking your arms. Hold at about shoulder level and slightly in front of your head. This is your starting position. Lower the bar down to the shoulders slowly as you inhale. Lift the bar back up to the starting position as you exhale. Repeat for the recommended amount of repetitions.",
    alts: ["arnold-press", "dumbbell-shoulder-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "arnold-press", name: "Arnold Dumbbell Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"],
    form: "Sit on an exercise bench with back support and hold two dumbbells in front of you at about upper chest level with your palms facing your body and your elbows bent. Tip: Your arms should be next to your torso. The starting position should look like the contracted portion of a dumbbell curl. Now to perform the movement, raise the dumbbells as you rotate the palms of your hands until they are facing forward. Continue lifting the dumbbells until your arms are extended above you in straight arm position. Breathe out as you perform this portion of the movement. After a second pause at the top, begin to lower the dumbbells to the original position by rotating the palms of your hands towards you. Tip: The left arm will be rotated in a counter clockwise manner while the right one will be rotated clockwise. Breathe in as you perform this portion of the movement. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "dumbbell-shoulder-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "side-lateral-raise", name: "Side Lateral Raise", category: "Shoulders", tier: "S+", region: "upper",
    primary: "Side Delts", secondary: [],
    form: "Pick a couple of dumbbells and stand with a straight torso and the dumbbells by your side at arms length with the palms of the hand facing you. This will be your starting position. While maintaining the torso in a stationary position (no swinging), lift the dumbbells to your side with a slight bend on the elbow and the hands slightly tilted forward as if pouring water in a glass. Continue to go up until you arms are parallel to the floor. Exhale as you execute this movement and pause for a second at the top. Lower the dumbbells back down slowly to the starting position as you inhale. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "arnold-press", "cable-rear-delt-fly", "dumbbell-shoulder-press"] },
  { id: "cable-rear-delt-fly", name: "Cable Rear Delt Fly", category: "Shoulders", tier: "A", region: "upper",
    primary: "Rear Delts", secondary: ["Upper Back"],
    form: "Adjust the pulleys to the appropriate height and adjust the weight. The pulleys should be above your head. Grab the left pulley with your right hand and the right pulley with your left hand, crossing them in front of you. This will be your starting position. Initiate the movement by moving your arms back and outward, keeping your arms straight as you execute the movement. Pause at the end of the motion before returning the handles to the start position.",
    alts: ["barbell-shoulder-press", "arnold-press", "side-lateral-raise", "dumbbell-shoulder-press"] },
  { id: "dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"],
    form: "While holding a dumbbell in each hand, sit on a military press bench or utility bench that has back support. Place the dumbbells upright on top of your thighs. Now raise the dumbbells to shoulder height one at a time using your thighs to help propel them up into position. Make sure to rotate your wrists so that the palms of your hands are facing forward. This is your starting position. Now, exhale and push the dumbbells upward until they touch at the top. Then, after a brief pause at the top contracted position, slowly lower the weights back down to the starting position while inhaling. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-shoulder-press", "arnold-press", "side-lateral-raise", "cable-rear-delt-fly"] },
  { id: "barbell-curl", name: "Barbell Curl", category: "Arms", tier: "S", region: "upper",
    primary: "Biceps", secondary: ["Forearms"],
    form: "Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position. While holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move. Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard. Slowly begin to bring the bar back to starting position as your breathe in. Repeat for the recommended amount of repetitions.",
    alts: ["hammer-curls", "preacher-curl", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "hammer-curls", name: "Hammer Curls", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"],
    form: "Stand up with your torso upright and a dumbbell on each hand being held at arms length. The elbows should be close to the torso. The palms of the hands should be facing your torso. This will be your starting position. Now, while holding your upper arm stationary, exhale and curl the weight forward while contracting the biceps. Continue to raise the weight until the biceps are fully contracted and the dumbbell is at shoulder level. Hold the contracted position for a brief moment as you squeeze the biceps. Tip: Focus on keeping the elbow stationary and only moving your forearm. After the brief pause, inhale and slowly begin the lower the dumbbells back down to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-curl", "preacher-curl", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "preacher-curl", name: "Preacher Curl", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"],
    form: "To perform this movement you will need a preacher bench and an E-Z bar. Grab the E-Z curl bar at the close inner handle (either have someone hand you the bar which is preferable or grab the bar from the front bar rest provided by most preacher benches). The palm of your hands should be facing forward and they should be slightly tilted inwards due to the shape of the bar. With the upper arms positioned against the preacher bench pad and the chest against it, hold the E-Z Curl Bar at shoulder length. This will be your starting position. As you breathe in, slowly lower the bar until your upper arm is extended and the biceps is fully stretched. As you exhale, use the biceps to curl the weight up until your biceps is fully contracted and the bar is at shoulder height. Squeeze the biceps hard and hold this position for a second. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-curl", "hammer-curls", "triceps-pushdown", "ez-bar-skullcrusher"] },
  { id: "triceps-pushdown", name: "Triceps Pushdown", category: "Arms", tier: "S", region: "upper",
    primary: "Triceps", secondary: [],
    form: "Attach a straight or angled bar to a high pulley and grab with an overhand grip (palms facing down) at shoulder width. Standing upright with the torso straight and a very small inclination forward, bring the upper arms close to your body and perpendicular to the floor. The forearms should be pointing up towards the pulley as they hold the bar. This is your starting position. Using the triceps, bring the bar down until it touches the front of your thighs and the arms are fully extended perpendicular to the floor. The upper arms should always remain stationary next to your torso and only the forearms should move. Exhale as you perform this movement. After a second hold at the contracted position, bring the bar slowly up to the starting point. Breathe in as you perform this step. Repeat for the recommended amount of repetitions.",
    alts: ["ez-bar-skullcrusher", "bench-dips", "barbell-curl", "hammer-curls"] },
  { id: "ez-bar-skullcrusher", name: "EZ-Bar Skullcrusher", category: "Arms", tier: "A", region: "upper",
    primary: "Triceps", secondary: [],
    form: "Using a close grip, lift the EZ bar and hold it with your elbows in as you lie on the bench. Your arms should be perpendicular to the floor. This will be your starting position. Keeping the upper arms stationary, lower the bar by allowing the elbows to flex. Inhale as you perform this portion of the movement. Pause once the bar is directly above the forehead. Lift the bar back to the starting position by extending the elbow and exhaling. Repeat.",
    alts: ["triceps-pushdown", "bench-dips", "barbell-curl", "hammer-curls"] },
  { id: "bench-dips", name: "Bench Dips", category: "Arms", tier: "B", region: "upper",
    primary: "Triceps", secondary: ["Mid Chest"],
    form: "For this exercise you will need to place a bench behind your back. With the bench perpendicular to your body, and while looking away from it, hold on to the bench on its edge with the hands fully extended, separated at shoulder width. The legs will be extended forward, bent at the waist and perpendicular to your torso. This will be your starting position. Slowly lower your body as you inhale by bending at the elbows until you lower yourself far enough to where there is an angle slightly smaller than 90 degrees between the upper arm and the forearm. Tip: Keep the elbows as close as possible throughout the movement. Forearms should always be pointing down. Using your triceps to bring your torso up again, lift yourself back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "ez-bar-skullcrusher", "barbell-curl", "hammer-curls"] },
  { id: "barbell-squat", name: "Barbell Squat", category: "Legs", tier: "S+", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"],
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack to just below shoulder level. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it. Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times and also maintain a straight back. This will be your starting position. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances discussed in the foot stances section). Begin to slowly lower the bar by bending the knees and hips as you maintain a straight posture with the head up. Continue down until the angle between the upper leg and the calves becomes slightly less than 90-degrees. Inhale as you perform this portion of the movement. Tip: If you performed the exercise correctly, the front of the knees should make an imaginary straight line with the toes that is perpendicular to the front. If your knees are past that imaginary line (if they are past your toes) then you are placing undue stress on the knee and the exercise has been performed incorrectly. Begin to raise the bar as you exhale by pushing the floor with the heel of your foot as you straighten the legs again and go back to the starting position. Repeat for the recommended amount of repetitions.",
    alts: ["leg-press", "front-squat", "goblet-squat", "barbell-lunge"] },
  { id: "leg-press", name: "Leg Press", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"],
    form: "Using a leg press machine, sit down on the machine and place your legs on the platform directly in front of you at a medium (shoulder width) foot stance. (Note: For the purposes of this discussion we will use the medium stance described above which targets overall development; however you can choose any of the three stances described in the foot positioning section). Lower the safety bars holding the weighted platform in place and press the platform all the way up until your legs are fully extended in front of you. Tip: Make sure that you do not lock your knees. Your torso and the legs should make a perfect 90-degree angle. This will be your starting position. As you inhale, slowly lower the platform until your upper and lower legs make a 90-degree angle. Pushing mainly with the heels of your feet and using the quadriceps go back to the starting position as you exhale. Repeat for the recommended amount of repetitions and ensure to lock the safety pins properly once you are done. You do not want that platform falling on you fully loaded.",
    alts: ["barbell-squat", "front-squat", "goblet-squat", "barbell-lunge"] },
  { id: "front-squat", name: "Front Squat (Clean Grip)", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: ["Glutes"],
    form: "To begin, first set the bar in a rack slightly below shoulder level. Rest the bar on top of the deltoids, pushing into the clavicles, and lightly touching the throat. Your hands should be in a clean grip, touching the bar only with your fingers to help keep it in position. Lift the bar off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head and elbows up at all times. This will be your starting position. Bend at the knees, sitting down between your legs. Continue down until your hamstrings are on your calves. Keep your knees aligned with your feet by consciously using your abductors to push your knees out as you squat. Begin to raise the bar as you exhale by pushing the floor mainly with the heel or middle of your foot as you straighten the legs again and return to the starting position.",
    alts: ["barbell-squat", "leg-press", "goblet-squat", "barbell-lunge"] },
  { id: "romanian-deadlift", name: "Romanian Deadlift", category: "Legs", tier: "S", region: "lower",
    primary: "Hamstrings", secondary: ["Glutes", "Lower Back"],
    form: "Put a barbell in front of you on the ground and grab it using a pronated (palms facing down) grip that a little wider than shoulder width. Tip: Depending on the weight used, you may need wrist wraps to perform the exercise and also a raised platform in order to allow for better range of motion. Bend the knees slightly and keep the shins vertical, hips back and back straight. This will be your starting position. Keeping your back and arms completely straight at all times, use your hips to lift the bar as you exhale. Tip: The movement should not be fast but steady and under control. Once you are standing completely straight up, lower the bar by pushing the hips back, only slightly bending the knees, unlike when squatting. Tip: Take a deep breath at the start of the movement and keep your chest up. Hold your breath as you lower and exhale as you complete the movement. Repeat for the recommended amount of repetitions.",
    alts: ["lying-leg-curls", "barbell-squat", "leg-press", "front-squat"] },
  { id: "lying-leg-curls", name: "Lying Leg Curls", category: "Legs", tier: "A", region: "lower",
    primary: "Hamstrings", secondary: [],
    form: "Adjust the machine lever to fit your height and lie face down on the leg curl machine with the pad of the lever on the back of your legs (just a few inches under the calves). Tip: Preferably use a leg curl machine that is angled as opposed to flat since an angled position is more favorable for hamstrings recruitment. Keeping the torso flat on the bench, ensure your legs are fully stretched and grab the side handles of the machine. Position your toes straight (or you can also use any of the other two stances described on the foot positioning section). This will be your starting position. As you exhale, curl your legs up as far as possible without lifting the upper legs from the pad. Once you hit the fully contracted position, hold it for a second. As you inhale, bring the legs back to the initial position. Repeat for the recommended amount of repetitions.",
    alts: ["romanian-deadlift", "barbell-squat", "leg-press", "front-squat"] },
  { id: "barbell-hip-thrust", name: "Barbell Hip Thrust", category: "Legs", tier: "S", region: "lower",
    primary: "Glutes", secondary: ["Hamstrings"],
    form: "Begin seated on the ground with a bench directly behind you. Have a loaded barbell over your legs. Using a fat bar or having a pad on the bar can greatly reduce the discomfort caused by this exercise. Roll the bar so that it is directly above your hips, and lean back against the bench so that your shoulder blades are near the top of it. Begin the movement by driving through your feet, extending your hips vertically through the bar. Your weight should be supported by your shoulder blades and your feet. Extend as far as possible, then reverse the motion to return to the starting position.",
    alts: ["barbell-squat", "leg-press", "front-squat", "romanian-deadlift"] },
  { id: "standing-calf-raise", name: "Standing Barbell Calf Raise", category: "Legs", tier: "A", region: "lower",
    primary: "Calves", secondary: [],
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack that best matches your height. Once the correct height is chosen and the bar is loaded, step under the bar and place the bar on the back of your shoulders (slightly below the neck). Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and position your legs using a shoulder width medium stance with the toes slightly pointed out. Keep your head up at all times as looking down will get you off balance and also maintain a straight back. The knees should be kept with a slight bend; never locked. This will be your starting position. Tip: For better range of motion you may also place the ball of your feet on a wooden block but be careful as this option requires more balance and a sturdy block. Raise your heels as you breathe out by extending your ankles as high as possible and flexing your calf. Ensure that the knee is kept stationary at all times. There should be no bending at any time. Hold the contracted position by a second before you start to go back down. Go back slowly to the starting position as you breathe in by lowering your heels as you bend the ankles until calves are stretched. Repeat for the recommended amount of repetitions.",
    alts: ["barbell-squat", "leg-press", "front-squat", "romanian-deadlift"] },
  { id: "goblet-squat", name: "Goblet Squat", category: "Legs", tier: "A", region: "lower",
    primary: "Quads", secondary: ["Glutes"],
    form: "Stand holding a light kettlebell by the horns close to your chest. This will be your starting position. Squat down between your legs until your hamstrings are on your calves. Keep your chest and head up and your back straight. At the bottom position, pause and use your elbows to push your knees out. Return to the starting position, and repeat for 10-20 repetitions.",
    alts: ["barbell-squat", "leg-press", "front-squat", "barbell-lunge"] },
  { id: "barbell-lunge", name: "Barbell Lunge", category: "Legs", tier: "A", region: "lower",
    primary: "Quads", secondary: ["Glutes", "Hamstrings"],
    form: "This exercise is best performed inside a squat rack for safety purposes. To begin, first set the bar on a rack just below shoulder level. Once the correct height is chosen and the bar is loaded, step under the bar and place the back of your shoulders (slightly below the neck) across it. Hold on to the bar using both arms at each side and lift it off the rack by first pushing with your legs and at the same time straightening your torso. Step away from the rack and step forward with your right leg and squat down through your hips, while keeping the torso upright and maintaining balance. Inhale as you go down. Note: Do not allow your knee to go forward beyond your toes as you come down, as this will put undue stress on the knee joint. li> Using mainly the heel of your foot, push up and go back to the starting position as you exhale. Repeat the movement for the recommended amount of repetitions and then perform with the left leg.",
    alts: ["barbell-squat", "leg-press", "front-squat", "goblet-squat"] },
  { id: "cable-crunch", name: "Cable Crunch", category: "Core", tier: "S", region: "upper",
    primary: "Abs", secondary: [],
    form: "Kneel below a high pulley that contains a rope attachment. Grasp cable rope attachment and lower the rope until your hands are placed next to your face. Flex your hips slightly and allow the weight to hyperextend the lower back. This will be your starting position. With the hips stationary, flex the waist as you contract the abs so that the elbows travel towards the middle of the thighs. Exhale as you perform this portion of the movement and hold the contraction for a second. Slowly return to the starting position as you inhale. Tip: Make sure that you keep constant tension on the abs throughout the movement. Also, do not choose a weight so heavy that the lower back handles the brunt of the work. Repeat for the recommended amount of repetitions.",
    alts: ["hanging-leg-raise", "plank", "reverse-crunch"] },
  { id: "hanging-leg-raise", name: "Hanging Leg Raise", category: "Core", tier: "S", region: "upper", loadType: "bodyweight_plus",
    primary: "Abs", secondary: ["Hip Flexors"],
    form: "Hang from a chin-up bar with both arms extended at arms length in top of you using either a wide grip or a medium grip. The legs should be straight down with the pelvis rolled slightly backwards. This will be your starting position. Raise your legs until the torso makes a 90-degree angle with the legs. Exhale as you perform this movement and hold the contraction for a second or so. Go back slowly to the starting position as you breathe in. Repeat for the recommended amount of repetitions.",
    alts: ["cable-crunch", "plank", "reverse-crunch"] },
  { id: "plank", name: "Plank", category: "Core", tier: "A", region: "upper",
    primary: "Abs", secondary: [],
    form: "Get into a prone position on the floor, supporting your weight on your toes and your forearms. Your arms are bent and directly below the shoulder. Keep your body straight at all times, and hold this position as long as possible. To increase difficulty, an arm or leg can be raised.",
    alts: ["cable-crunch", "hanging-leg-raise", "reverse-crunch"] },
  { id: "reverse-crunch", name: "Reverse Crunch", category: "Core", tier: "A", region: "upper",
    primary: "Abs", secondary: ["Hip Flexors"],
    form: "Lie down on the floor with your legs fully extended and arms to the side of your torso with the palms on the floor. Your arms should be stationary for the entire exercise. Move your legs up so that your thighs are perpendicular to the floor and feet are together and parallel to the floor. This is the starting position. While inhaling, move your legs towards the torso as you roll your pelvis backwards and you raise your hips off the floor. At the end of this movement your knees will be touching your chest. Hold the contraction for a second and move your legs back to the starting position while exhaling. Repeat for the recommended amount of repetitions.",
    alts: ["cable-crunch", "hanging-leg-raise", "plank"] },
  { id: "jm-press", name: "JM Press", category: "Arms", tier: "S", region: "upper",
    primary: "Triceps", secondary: ["Mid Chest"],
    form: "Start the exercise the same way you would a close grip bench press. You will lie on a flat bench while holding a barbell at arms length (fully extended) with the elbows in. However, instead of having the arms perpendicular to the torso, make sure the bar is set in a direct line above the upper chest. This will be your starting position. Now beginning from a fully extended position lower the bar down as if performing a lying triceps extension. Inhale as you perform this movement. When you reach the half way point, let the bar roll back about one inch by moving the upper arms towards your legs until they are perpendicular to the torso. Tip: Keep the bend at the elbows constant as you bring the upper arms forward. As you exhale, press the bar back up by using the triceps to perform a close grip bench press. Now go back to the starting position and start over. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "ez-bar-skullcrusher", "triceps-extension"] },
  { id: "triceps-extension", name: "Cable Rope Overhead Triceps Extension", category: "Arms", tier: "A", region: "upper",
    primary: "Triceps", secondary: [],
    form: "Attach a rope to the bottom pulley of the pulley machine. Grasping the rope with both hands, extend your arms with your hands directly above your head using a neutral grip (palms facing each other). Your elbows should be in close to your head and the arms should be perpendicular to the floor with the knuckles aimed at the ceiling. This will be your starting position. Slowly lower the rope behind your head as you hold the upper arms stationary. Inhale as you perform this movement and pause when your triceps are fully stretched. Return to the starting position by flexing your triceps as you breathe out. Repeat for the recommended amount of repetitions.",
    alts: ["triceps-pushdown", "jm-press", "ez-bar-skullcrusher"] },
  { id: "leg-extension", name: "Leg Extensions", category: "Legs", tier: "S", region: "lower",
    primary: "Quads", secondary: [],
    form: "For this exercise you will need to use a leg extension machine. First choose your weight and sit on the machine with your legs under the pad (feet pointed forward) and the hands holding the side bars. This will be your starting position. Tip: You will need to adjust the pad so that it falls on top of your lower leg (just above your feet). Also, make sure that your legs form a 90-degree angle between the lower and upper leg. If the angle is less than 90-degrees then that means the knee is over the toes which in turn creates undue stress at the knee joint. If the machine is designed that way, either look for another machine or just make sure that when you start executing the exercise you stop going down once you hit the 90-degree angle. Using your quadriceps, extend your legs to the maximum as you exhale. Ensure that the rest of the body remains stationary on the seat. Pause a second on the contracted position. Slowly lower the weight back to the original position as you inhale, ensuring that you do not go past the 90-degree angle limit. Repeat for the recommended amount of times.",
    alts: ["barbell-squat", "leg-press"] },
  { id: "adductor", name: "Hip Adduction Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Adductors", secondary: ["Glutes","Hamstrings"],
    form: "To begin, sit down on the adductor machine and select a weight you are comfortable with. When your legs are positioned properly on the leg pads of the machine, grip the handles on each side. Your entire upper body (from the waist up) should be stationary. This is the starting position. Slowly press against the machine with your legs to move them towards each other while exhaling. Feel the contraction for a second and begin to move your legs back to the starting position while breathing in. Note: Remember to keep your upper body stationary and avoid fast jerking motions in order to prevent any injuries from occurring. Repeat for the recommended amount of repetitions.",
    alts: ["hip-abduction", "leg-extension"] },
  { id: "sldl", name: "Stiff-Legged Barbell Deadlift", category: "Legs", tier: "S", region: "lower",
    primary: "Hamstrings", secondary: ["Glutes", "Lower Back"],
    form: "Grasp a bar using an overhand grip (palms facing down). You may need some wrist wraps if using a significant amount of weight. Stand with your torso straight and your legs spaced using a shoulder width or narrower stance. The knees should be slightly bent. This is your starting position. Keeping the knees stationary, lower the barbell to over the top of your feet by bending at the hips while keeping your back straight. Keep moving forward as if you were going to pick something from the floor until you feel a stretch on the hamstrings. Inhale as you perform this movement. Start bringing your torso up straight again by extending your hips until you are back at the starting position. Exhale as you perform this movement. Repeat for the recommended amount of repetitions.",
    alts: ["romanian-deadlift", "lying-leg-curls"] },
  /* ---------- v2 split additions: machine & cable focus (images: custom clipart coming) ---------- */
  { id: "incline-machine-press", name: "Incline Machine Press", category: "Chest", tier: "S+", region: "upper", sets: 3,
    primary: "Upper Chest", secondary: ["Front Delts", "Triceps"],
    form: "Set the seat so the handles line up with your upper chest at roughly a 30° press angle. Keep your shoulder blades pinned back and down against the pad. Press up and slightly in until your arms are almost locked, then lower under control until you feel a deep stretch across the upper chest. Don't let your shoulders roll forward at the bottom.",
    alts: ["incline-db-press", "low-cable-crossover", "machine-bench-press"] },
  { id: "machine-shoulder-press", name: "Machine Shoulder Press", category: "Shoulders", tier: "S", region: "upper",
    primary: "Front Delts", secondary: ["Side Delts", "Triceps"],
    form: "Adjust the seat so the handles start around chin height. Keep your back flat on the pad and your core braced. Press straight up without locking out hard, then lower slowly until your hands are level with your ears. Keep your elbows slightly in front of your body rather than flared straight out to the sides.",
    alts: ["dumbbell-shoulder-press", "barbell-shoulder-press", "arnold-press"] },
  { id: "cable-lateral-raise", name: "Cable Lateral Raise", category: "Shoulders", tier: "S+", region: "upper", sets: 3, repTarget: 12,
    primary: "Side Delts", secondary: [],
    form: "Set a single cable to the lowest position and stand side-on, holding the handle in the far hand across your body. Lean slightly away from the stack. Raise your arm out to the side, leading with the elbow, until it's level with your shoulder. Lower slowly and stop just before the weight stack touches so the side delt stays under tension. No swinging — if you need momentum, the weight is too heavy.",
    alts: ["side-lateral-raise", "cable-y-raise"] },
  { id: "single-arm-cable-pulldown", name: "Single-Arm Cable Pulldown", category: "Back", tier: "S+", region: "upper", sets: 3,
    primary: "Lats", secondary: ["Biceps"],
    form: "Set a cable high and kneel or sit slightly to the side of it, holding a D-handle with one hand. Start with your arm fully stretched overhead so you feel the lat lengthen. Pull your elbow down and in towards your hip, not behind you. Pause, then let the arm travel all the way back up into the stretch. Focus on the lower lat — this is the width builder.",
    alts: ["neutral-grip-pulldown", "wide-grip-pulldown", "weighted-pull-ups"] },
  { id: "neutral-grip-pulldown", name: "Neutral-Grip Lat Pulldown", category: "Back", tier: "S", region: "upper", sets: 3,
    primary: "Lats", secondary: ["Biceps", "Upper Back"],
    form: "Use a close or medium neutral-grip handle and lock your knees under the pads. Lean back very slightly with your chest up. Drive your elbows down towards your sides until the handle reaches your upper chest. Squeeze for a second, then let the handle rise until your arms are straight and your lats are fully stretched.",
    alts: ["single-arm-cable-pulldown", "wide-grip-pulldown", "weighted-pull-ups"] },
  { id: "chest-supported-row", name: "Chest-Supported Row (Elbows Out)", category: "Back", tier: "S+", region: "upper", sets: 3,
    primary: "Mid Back", secondary: ["Rear Delts", "Upper Back"],
    form: "Set the chest pad so you can reach the handles with your arms fully extended. Use a wide or pronated grip with your elbows flared to about 45°. Pull your elbows back and squeeze your shoulder blades together hard, keeping your chest on the pad. Lower slowly until your shoulder blades spread apart. This targets the rhomboids and mid traps for back thickness.",
    alts: ["chest-supported-tbar-row", "seated-cable-rows", "tbar-row"] },
  { id: "chest-supported-tbar-row", name: "Chest-Supported T-Bar Row", category: "Back", tier: "S", region: "upper",
    primary: "Mid Back", secondary: ["Lats", "Upper Back"],
    form: "Lie face-down on the T-bar pad with your feet set firmly. Grab the handles and let your arms hang fully stretched. Row the handles towards your lower chest, driving your elbows back. Pause at the top, then lower all the way down. Keep your chest on the pad the whole time so your lower back stays out of it.",
    alts: ["chest-supported-row", "tbar-row", "seated-cable-rows"] },
  { id: "cable-pullover", name: "Cable Pullover", category: "Back", tier: "A", region: "upper",
    primary: "Lats", secondary: [],
    form: "Attach a rope or straight bar to a high cable. Step back, hinge forward slightly and start with your arms extended overhead and a soft bend in your elbows. Sweep the handle down in an arc to your thighs using your lats, keeping your arms almost straight. Let it travel back up slowly until you feel a big stretch through your lats.",
    alts: ["single-arm-cable-pulldown", "neutral-grip-pulldown"] },
  { id: "machine-shrug", name: "Machine Shrug", category: "Back", tier: "A", region: "upper", repTarget: 10,
    primary: "Traps", secondary: [],
    form: "Stand or sit in the shrug machine with the handles at your sides and arms straight. Shrug your shoulders straight up towards your ears — don't roll them. Hold the top for a second, then lower slowly into a full stretch. Keep your arms straight; it's a shoulder movement, not a curl.",
    alts: ["cable-shrug"] },
  { id: "cable-shrug", name: "Cable Shrug", category: "Back", tier: "A", region: "upper", repTarget: 10,
    primary: "Traps", secondary: [],
    form: "Set both cables (or a straight bar) at the lowest position and stand between them with your arms straight. Shrug straight up and slightly back, hold the squeeze for a second, then lower slowly into the stretch. Cables keep tension on the traps at the bottom, where dumbbells go slack.",
    alts: ["machine-shrug"] },
  { id: "cable-y-raise", name: "Cable Y-Raise", category: "Back", tier: "A", region: "upper", repTarget: 12,
    primary: "Lower Traps", secondary: ["Side Delts", "Rear Delts"],
    form: "Cross two low cables so you're holding the left cable in your right hand and vice versa. Hinge forward slightly with a flat back. Raise your arms up and out into a Y shape, thumbs pointing up, until your arms are in line with your ears. Lower slowly. Use light weight — this is for the lower traps and shoulder health, not ego.",
    alts: ["cable-lateral-raise", "reverse-pec-deck"] },
  { id: "reverse-pec-deck", name: "Reverse Pec Deck", category: "Shoulders", tier: "S", region: "upper", repTarget: 12,
    primary: "Rear Delts", secondary: ["Upper Back"],
    form: "Sit facing the pad with the handles set so your arms start straight out in front at shoulder height. Keeping a slight bend in your elbows, sweep your arms out and back until they're in line with your body. Think about pushing out to the sides rather than squeezing your shoulder blades. Return slowly.",
    alts: ["cable-rear-delt-fly", "cable-y-raise"] },
  { id: "machine-preacher-curl", name: "Machine Preacher Curl", category: "Arms", tier: "S", region: "upper",
    primary: "Biceps", secondary: ["Forearms"],
    form: "Adjust the seat so your armpits sit snugly over the top of the pad. Start with your arms almost fully straight. Curl the handles up without lifting your elbows off the pad, squeeze at the top, then lower slowly all the way back into the stretch. The stretched bottom half is where the growth is — don't cut it short.",
    alts: ["preacher-curl", "cable-curl"] },
  { id: "cable-curl", name: "Cable Curl", category: "Arms", tier: "A", region: "upper",
    primary: "Biceps", secondary: ["Forearms"],
    form: "Attach a straight or EZ bar to a low cable. Stand tall with your elbows pinned to your sides. Curl the bar up to your shoulders, squeeze, then lower under control until your arms are fully straight. Keep your elbows still — if they drift forward, your front delts are taking over.",
    alts: ["machine-preacher-curl", "barbell-curl"] },
  { id: "hack-squat", name: "Hack Squat", category: "Legs", tier: "S+", region: "lower",
    primary: "Quads", secondary: ["Glutes"],
    form: "Set your feet shoulder-width apart in the middle of the platform with your back flat against the pad. Release the safeties and lower until your thighs are at least parallel, letting your knees travel forward over your toes. Drive back up through your whole foot without locking out hard. Re-engage the safeties when you're done.",
    alts: ["leg-press", "barbell-squat"] },
  { id: "seated-leg-curl", name: "Seated Leg Curl", category: "Legs", tier: "S+", region: "lower",
    primary: "Hamstrings", secondary: [],
    form: "Adjust the back pad so your knees line up with the machine's pivot point and lock the thigh pad down firmly. Lean your torso slightly forward for a deeper hamstring stretch. Curl your heels down and back as far as possible, squeeze, then return slowly until your legs are almost straight.",
    alts: ["lying-leg-curls", "romanian-deadlift"] },
  { id: "machine-calf-raise", name: "Standing Calf Raise Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Calves", secondary: [],
    form: "Set the shoulder pads so you start with your knees soft and the balls of your feet on the edge of the platform. Drop your heels as low as they go and pause for a second in the stretch. Push up onto your toes as high as possible, squeeze, then lower slowly. Pausing at the bottom removes the bounce.",
    alts: ["seated-calf-raise", "standing-calf-raise"] },
  { id: "seated-calf-raise", name: "Seated Calf Raise", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Calves", secondary: [],
    form: "Sit with the pad resting on your lower thighs and the balls of your feet on the platform. Release the safety, drop your heels into a full stretch and pause. Press up as high as you can, squeeze, then lower slowly. The bent-knee position hits the soleus, which the standing version misses.",
    alts: ["machine-calf-raise", "standing-calf-raise"] },
  { id: "hip-abduction", name: "Hip Abduction Machine", category: "Legs", tier: "A", region: "lower", repTarget: 12,
    primary: "Abductors", secondary: ["Glutes"],
    form: "Sit in the machine with the pads on the outside of your knees. Push your knees out as wide as possible, pause for a second, then return slowly without letting the weight stack touch. Leaning your torso slightly forward shifts more of the work into the glutes.",
    alts: ["adductor", "hip-thrust-machine"] },
  { id: "hip-thrust-machine", name: "Hip Thrust Machine", category: "Legs", tier: "S", region: "lower",
    primary: "Glutes", secondary: ["Hamstrings"],
    form: "Set up with your upper back on the pad and the belt or pad across your hips, feet flat and roughly shoulder-width apart. Tuck your chin and drive your hips up until your body is in a straight line from shoulders to knees. Squeeze your glutes hard at the top, then lower under control.",
    alts: ["barbell-hip-thrust", "romanian-deadlift"] },
  { id: "back-extension", name: "45° Back Extension", category: "Back", tier: "A", region: "lower", loadType: "bodyweight_plus",
    primary: "Lower Back", secondary: ["Glutes", "Hamstrings"],
    form: "Set the pad just below your hip crease. Hold a plate to your chest for added weight (log it as +kg). Lower your torso with a neutral spine until you feel a stretch in your hamstrings, then raise back up until your body is in a straight line. Don't hyperextend at the top — stop at straight.",
    alts: ["romanian-deadlift", "hip-thrust-machine"] },
  { id: "deadlift", name: "Barbell Deadlift", category: "Back", tier: "S+", region: "lower", repTarget: 6,
    primary: "Lower Back", secondary: ["Glutes", "Hamstrings", "Upper Back"],
    form: "Stand with the bar over your mid-foot, feet hip-width apart. Hinge down and grip just outside your legs. Pull the slack out of the bar, brace your core hard and keep your back flat. Push the floor away with your legs and stand up tall, keeping the bar dragging up your legs. Lower it the same way under control. Stop the set when your back starts to round — this one is taken 1–2 reps short of failure, not to it.",
    alts: ["romanian-deadlift", "back-extension", "hip-thrust-machine"] },
  { id: "cable-woodchop", name: "Cable Woodchop (High to Low)", category: "Core", tier: "A", region: "upper", repTarget: 12,
    primary: "Abs", secondary: [],
    form: "Set a cable high and stand side-on with your feet wide. Hold the handle with both hands above your far shoulder, arms almost straight. Rotate your torso and pull the handle down and across your body to the opposite hip, pivoting your back foot. Return slowly. The movement comes from rotating through your trunk — no side bending. Do both sides; log one side's reps.",
    alts: ["cable-crunch", "hanging-leg-raise"] },
];
// Exercise images are your own artwork: drop a PNG named after the exercise id into
// web/public/exercises/ (e.g. public/exercises/hack-squat.png) and it shows up
// everywhere. Missing files fall back to a "No image" tile.
EX.forEach(e => { e.image = `/exercises/${e.id}.png`; });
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

// Banner artwork for each day lives in public/hero/<day>.png
export const bannerFor = (day) => `/hero/${day.toLowerCase().replace(/\s+/g, "-")}.png`;

// Every week (Mon–Sun) that has at least one session, newest first, with how many
// different days were trained — used by the Streak screen.
export function weekSummaries(sessions) {
  const byWeek = new Map();
  for (const s of sessions) {
    const wk = weekStart(s.date);
    if (!byWeek.has(wk)) byWeek.set(wk, new Set());
    byWeek.get(wk).add(localDayKey(s.date));
  }
  return [...byWeek.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([wk, days]) => ({ start: new Date(wk), days: days.size, complete: days.size >= WEEKLY_TARGET }));
}

// Best top set ever logged for an exercise (before a given session id, if passed).
export function bestTopSet(history, exerciseId, excludeSessionId) {
  const hist = (history[exerciseId] || []).filter(h => h.sessionId !== excludeSessionId);
  if (!hist.length) return null;
  return Math.max(...hist.map(h => Math.max(...h.sets.map(s => s.weight || 0))));
}

export {
  REST_SECONDS, REP_TARGET, DEFAULT_SETS, WEEKLY_TARGET, PROGRAM_VERSION,
  EX, EX_BY_ID, CATEGORIES, DEFAULT_PROGRAM, DAY_ORDER,
  STORAGE_KEY, DEFAULT_STATE, loadState, saveState,
  SESSION_STORAGE_KEY, loadSession, saveSession,
  loadFoodDay, saveFoodDay, loadFavorites, saveFavorites, listFoodLogDates,
  fmt1, todayISO, shortDate, mmss,
  incrementFor, repTargetFor, setsFor, isBodyweightPlus, latestBodyweight, effectiveWeight, formatLoad,
  computeWeeklyStreak, totalGymHours, computeTargets,
};
