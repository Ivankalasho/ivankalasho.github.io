R='../../js/gun/'
def sub(p,a,b,n=1):
    s=open(p).read(); assert s.count(a)==n,(p,a,s.count(a)); open(p,'w').write(s.replace(a,b))
sub(R+'gmap.js',"  // ---- the edge of the world","""  // ---- ceiling lights
  for (const [x, y, z, e] of [[-21.5, 3.13, -2.4, 4.5], [-24, 3.13, 5.4, 3.6], [-18.7, 3.13, 5.2, 3.8], [-20.6, 3.13, 10.2, 3.6], [-24, 6.53, -3, 4], [-19, 6.53, -3, 4], [-24.4, 6.53, 4.2, 3.4], [-18.8, 6.53, 4.4, 3.8], [-21.5, 6.53, 9.6, 4], [-5.4, 3.2, -4.6, 3.6], [-5.4, 3.2, 3.8, 3.6], [19.6, 2.46, -12.4, 1.8], [21.4, 2.46, 4.5, 1.8], [19.4, 2.46, 15.6, 1.8]]) props.push({ k: 'lamp', x, y, z, c: 'white', e });
  // ---- the edge of the world""")
sub('mkmap.py',"LAMPS.extend([(-21.5,3.0,-1,2.2,2.0,1.6),(-24,3.0,5.5,1.8,1.65,1.3)]); ","")
sub(R+'world.js',"L = texture2D(tL, lu).rgb; L = L * L * 4.;","L = texture2D(tL, lu).rgb; L = lift(L * L * 4.);",2)
sub(R+'light.js',"float ggx(","// eyes get used to dim rooms: raise the dark end\nvec3 lift(vec3 L) { float l = dot(L, vec3(.3, .6, .1)) + .004; return L * (pow(l, .72) * .80 / l); }\nfloat ggx(")
