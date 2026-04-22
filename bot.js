const mineflayer = require('mineflayer');
const { pathfinder, Movements } = require('mineflayer-pathfinder');
const { GoalBlock, GoalFollow } = require('mineflayer-pathfinder').goals;

function createBot() {
  const bot = mineflayer.createBot({
    host: 'tbsmc.aternos.me',
    port: 54763,
    username: 'BocchiTheRock',
    version: '1.21.1' // تم تعديلها لتوافق الإصدار المستقر
  });

  bot.loadPlugin(pathfinder);

  const killedPlayers = new Set();
  let lastDamager = null;

  bot.once('spawn', () => {
    console.log('🤖 البوت دخل السيرفر');
    bot.chat('جاهز للحركة العشوائية والتفاعل!');

    const defaultMovements = new Movements(bot);
    bot.pathfinder.setMovements(defaultMovements);

    // حركات عشوائية
    setInterval(() => {
      const randomAction = Math.floor(Math.random() * 6);
      switch (randomAction) {
        case 0:
          bot.setControlState('forward', true);
          setTimeout(() => bot.setControlState('forward', false), Math.random() * 3000 + 2000);
          break;
        case 1:
          bot.setControlState('left', true);
          setTimeout(() => bot.setControlState('left', false), Math.random() * 3000 + 2000);
          break;
        case 2:
          bot.setControlState('right', true);
          setTimeout(() => bot.setControlState('right', false), Math.random() * 3000 + 2000);
          break;
        case 3:
          bot.setControlState('jump', true);
          setTimeout(() => bot.setControlState('jump', false), 500);
          break;
        case 4:
          bot.setControlState('forward', false);
          break;
        case 5:
          const bed = bot.findBlock({ matching: bot.registry.blocksByName.white_bed ? bot.registry.blocksByName.white_bed.id : 26, maxDistance: 10 });
          if (bed) {
            const goal = new GoalBlock(bed.position.x, bed.position.y, bed.position.z);
            bot.pathfinder.setGoal(goal, true);
            bot.chat('الذهاب للنوم...');
            bot.once('goal_reached', () => {
              bot.sleep(bed, (err) => {
                if (err) console.log('خطأ في النوم:', err.message);
                else console.log('البوت بدأ في النوم');
              });
            });
          }
          break;
      }
    }, Math.random() * 5000 + 3000);
  });

  // تحديد المهاجم الحقيقي
  bot.on('entitySwingArm', (entity) => {
    if (!entity || !entity.position || !bot.entity) return;

    const distance = bot.entity.position.distanceTo(entity.position);

    if (distance < 3) {
      lastDamager = entity;
      if (entity.type === 'player' && entity.username !== bot.username) {
        if (killedPlayers.has(entity.username)) {
          killedPlayers.delete(entity.username);
        }
        bot.chat(`اللاعب ${entity.username} هاجمني! سأرد.`);
      } else if (entity.type === 'mob') {
        bot.chat(`الوحش ${entity.name || 'غير معروف'} هاجمني! سأقاتله.`);
      }
      const goal = new GoalFollow(entity, 1);
      bot.pathfinder.setGoal(goal, true);
    }
  });

  bot.on('entityGone', (entity) => {
    if (entity.type === 'player' && entity.username !== bot.username) {
      // فقط إذا كان البوت هو من قتله فعلياً أو كان يطارده
      if (lastDamager && lastDamager.username === entity.username) {
        bot.chat(`لقد انتهيت من ${entity.username}!`);
        killedPlayers.add(entity.username);
        lastDamager = null;
        bot.pathfinder.setGoal(null);
      }
    }
    if (lastDamager && lastDamager.id === entity.id) {
      lastDamager = null;
      bot.pathfinder.setGoal(null);
    }
  });

  // الإصلاح الأساسي هنا في physicTick
  bot.on('physicTick', () => {
    // التأكد من وجود المهاجم ومن وجود البوت نفسه في العالم
    if (lastDamager && lastDamager.position && bot.entity && bot.entity.position) {
      const distance = bot.entity.position.distanceTo(lastDamager.position);
      if (distance < 4) {
        bot.lookAt(lastDamager.position.offset(0, lastDamager.height || 1.6, 0));
        bot.attack(lastDamager);
      }
    } else if (lastDamager) {
      // إذا فقدنا موقع المهاجم، نصفر الهدف
      lastDamager = null;
    }
  });

  // أوامر الدردشة
  bot.on('chat', (username, message) => {
    if (username === bot.username) return;

    if (message === 'اجمع لوت') {
      const log = bot.findBlock({ 
        matching: (block) => block.name.includes('log'), 
        maxDistance: 16 
      });
      if (log) {
        bot.chat('البوت يقطع الشجرة...');
        bot.dig(log, (err) => {
          if (err) return console.log(err);
          bot.chat('تم قطع الخشب!');
        });
      }
    }
  });

  // تحريك الرأس بشكل طبيعي
  setInterval(() => {
    if (!bot.entity || lastDamager) return; // لا يحرك رأسه عشوائياً أثناء القتال
    const dx = (Math.random() - 0.5) * 10;
    const dy = (Math.random() - 0.5) * 5;
    const dz = (Math.random() - 0.5) * 10;
    const targetPos = bot.entity.position.offset(dx, dy, dz);
    bot.lookAt(targetPos);
  }, 3000);

  bot.on('end', () => {
    console.log('❌ البوت خرج، إعادة دخول بعد 5 ثواني...');
    setTimeout(createBot, 5000);
  });

  bot.on('error', (err) => console.log('⚠️ خطأ:', err));
}

createBot();