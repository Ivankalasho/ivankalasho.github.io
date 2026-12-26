// Small fast ray tracer used for baking light. My own code.
#pragma once
#include <vector>
#include <cmath>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <thread>
#include <atomic>
struct V3{float x,y,z;};
static inline V3 operator+(V3 a,V3 b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V3 operator-(V3 a,V3 b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V3 operator*(V3 a,float s){return{a.x*s,a.y*s,a.z*s};} static inline V3 operator*(V3 a,V3 b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline float dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V3 cross(V3 a,V3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline V3 norm(V3 a){float l=std::sqrt(dot(a,a));return l>0?a*(1/l):V3{0,1,0};}
struct Tri{V3 a,e1,e2;int id;};
struct Node{V3 lo;int l;V3 hi;int n;};
struct BVH{
  std::vector<Tri> T;std::vector<Node> N;
  void build(const float*p,int n){T.resize(n);std::vector<V3> c(n);for(int i=0;i<n;i++){const float*q=p+i*9;V3 a{q[0],q[1],q[2]},b{q[3],q[4],q[5]},d{q[6],q[7],q[8]};T[i]={a,b-a,d-a,i};}N.clear();N.reserve(n*2);N.push_back({});split(0,0,n);}
  static V3 cen(const Tri&t){return t.a+(t.e1+t.e2)*(1/3.f);}
  void split(int k,int s,int n){V3 lo{1e9,1e9,1e9},hi{-1e9,-1e9,-1e9},cl=lo,ch=hi;auto gr=[](V3&l,V3&h,V3 p){l={std::min(l.x,p.x),std::min(l.y,p.y),std::min(l.z,p.z)};h={std::max(h.x,p.x),std::max(h.y,p.y),std::max(h.z,p.z)};};
    for(int i=s;i<s+n;i++){V3 a=T[i].a;gr(lo,hi,a);gr(lo,hi,a+T[i].e1);gr(lo,hi,a+T[i].e2);gr(cl,ch,cen(T[i]));}
    N[k].lo=lo;N[k].hi=hi;if(n<=4){N[k].l=s;N[k].n=n;return;}
    // binned surface area heuristic
    float best=1e30f;int bx=-1,bb=0;const int B=12;for(int ax=0;ax<3;ax++){float l=(&cl.x)[ax],h=(&ch.x)[ax];if(h-l<1e-6f)continue;V3 bl[B],bh[B];int bn[B]={0};for(int i=0;i<B;i++){bl[i]={1e9,1e9,1e9};bh[i]={-1e9,-1e9,-1e9};}float k1=B/(h-l);
      for(int i=s;i<s+n;i++){V3 c=cen(T[i]);int b=std::min(B-1,(int)(((&c.x)[ax]-l)*k1));bn[b]++;V3 a=T[i].a;gr(bl[b],bh[b],a);gr(bl[b],bh[b],a+T[i].e1);gr(bl[b],bh[b],a+T[i].e2);}
      auto ar=[](V3 l,V3 h){V3 d=h-l;return d.x<0?0.f:d.x*d.y+d.y*d.z+d.z*d.x;};float ra[B];int rn[B];V3 l2{1e9,1e9,1e9},h2{-1e9,-1e9,-1e9};int c=0;for(int i=B-1;i>0;i--){if(bn[i]){gr(l2,h2,bl[i]);gr(l2,h2,bh[i]);}c+=bn[i];ra[i]=ar(l2,h2);rn[i]=c;}
      l2={1e9,1e9,1e9};h2={-1e9,-1e9,-1e9};c=0;for(int i=0;i<B-1;i++){if(bn[i]){gr(l2,h2,bl[i]);gr(l2,h2,bh[i]);}c+=bn[i];float q=c*ar(l2,h2)+rn[i+1]*ra[i+1];if(c&&rn[i+1]&&q<best){best=q;bx=ax;bb=i;}}}
    int m;if(bx<0)m=s+n/2;else{float l=(&cl.x)[bx],h=(&ch.x)[bx],k1=B/(h-l);auto it=std::partition(T.begin()+s,T.begin()+s+n,[&](const Tri&t){V3 c=cen(t);return std::min(B-1,(int)(((&c.x)[bx]-l)*k1))<=bb;});m=it-T.begin();}
    if(m==s||m==s+n)m=s+n/2;int l=N.size();N.push_back({});N.push_back({});N[k].l=l;N[k].n=0;split(l,s,m-s);split(l+1,m,s+n-m);}
  static bool box(const Node&n,V3 o,V3 i,float t){float a=(n.lo.x-o.x)*i.x,b=(n.hi.x-o.x)*i.x,l=std::min(a,b),h=std::max(a,b);a=(n.lo.y-o.y)*i.y;b=(n.hi.y-o.y)*i.y;l=std::max(l,std::min(a,b));h=std::min(h,std::max(a,b));a=(n.lo.z-o.z)*i.z;b=(n.hi.z-o.z)*i.z;l=std::max(l,std::min(a,b));h=std::min(h,std::max(a,b));return h>=std::max(l,0.f)&&l<t;}
  // any: stop at the first hit. returns triangle id or -1
  int hit(V3 o,V3 d,float&t,bool any=false,float*bu=nullptr,float*bv=nullptr)const{V3 i{1/(std::fabs(d.x)<1e-9f?1e-9f:d.x),1/(std::fabs(d.y)<1e-9f?1e-9f:d.y),1/(std::fabs(d.z)<1e-9f?1e-9f:d.z)};int st[64],sp=0,r=-1;st[sp++]=0;
    while(sp){const Node&n=N[st[--sp]];if(!box(n,o,i,t))continue;if(n.n){for(int k=n.l;k<n.l+n.n;k++){const Tri&q=T[k];V3 p=cross(d,q.e2);float det=dot(q.e1,p);if(std::fabs(det)<1e-12f)continue;float f=1/det;V3 s=o-q.a;float u=dot(s,p)*f;if(u<0||u>1)continue;V3 w=cross(s,q.e1);float v=dot(d,w)*f;if(v<0||u+v>1)continue;float z=dot(q.e2,w)*f;if(z>1e-4f&&z<t){t=z;r=q.id;if(bu){*bu=u;*bv=v;}if(any)return r;}}}
      else{V3 c=(N[n.l].lo+N[n.l].hi)-(N[n.l+1].lo+N[n.l+1].hi);bool f=dot(c,d)<0;st[sp++]=f?n.l+1:n.l;st[sp++]=f?n.l:n.l+1;}}return r;}
};
struct Rng{uint32_t s;float f(){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1/16777216.f);}};
static inline V3 cosdir(V3 n,float a,float b){float r=std::sqrt(a),p=6.2831853f*b;V3 u=norm(std::fabs(n.x)>.7f?cross(n,V3{0,1,0}):cross(n,V3{1,0,0})),v=cross(n,u);return norm(u*(r*std::cos(p))+v*(r*std::sin(p))+n*std::sqrt(std::max(0.f,1-a)));}
template<class F>static void par(int n,int grain,F f){std::atomic<int> k{0};std::vector<std::thread> t;for(int i=0;i<4;i++)t.emplace_back([&]{for(;;){int s=k.fetch_add(grain);if(s>=n)return;f(s,std::min(n,s+grain));}});for(auto&q:t)q.join();}
