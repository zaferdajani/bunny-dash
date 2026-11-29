function love.conf(t)
  t.identity = "bunnydash"
  t.version = "11.5"
  t.window.title = "Bunny Dash"
  t.window.width, t.window.height = 1280, 720
  t.window.resizable = true
  t.window.highdpi = true
  t.window.vsync = 1
  t.window.minwidth, t.window.minheight = 640, 360
  t.modules.joystick = true
  t.modules.physics = false
  t.modules.video = false
end
