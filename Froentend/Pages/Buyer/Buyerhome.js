// Pages/Buyer/BuyerHome.js
// FreshLanka — Buyer Home Screen (updated)

import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, TextInput, Image,
} from "react-native";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons, MaterialIcons, Ionicons } from "@expo/vector-icons";
import { BASE_URL, FARMER_URL } from "../../config";
import { AppImage } from "../../components/ui";
import { remote } from "../../constants/images";

const THEME = {
  primary:"#4a6741", primaryDark:"#2e5c29", primaryBg:"#e8f5e9",
  gold:"#b07d00", goldLight:"#fff8e1",
  bg:"#f7f9f4", card:"#ffffff", border:"#dce8dc",
  textDark:"#1c3d1a", textMid:"#4a6741", textLight:"#7a9e76",
};

const SL_DISTRICTS = [
  "Colombo","Gampaha","Kalutara","Kandy","Matale","Nuwara Eliya",
  "Galle","Matara","Hambantota","Jaffna","Kilinochchi","Mannar",
  "Moneragala","Ratnapura","Kegalle",
];

const QUICK_ACTIONS = [
  { label:"Browse\nVegetables", icon:"storefront-outline", lib:"ion", iconColor:"#2e7d32", iconBg:"#e8f5e9", screen:"VegetableList" },
  { label:"Find\nFarmers",      icon:"search-outline",     lib:"ion", iconColor:"#c2410c", iconBg:"#fff3e0", screen:"BuyerMatch"    },
  { label:"My\nOrders",         icon:"receipt-outline",   lib:"ion", iconColor:"#1565c0", iconBg:"#e3f2fd", screen:"MyOrders"       },
  { label:"Messages",           icon:"chatbubble-outline",lib:"ion", iconColor:"#6a1b9a", iconBg:"#f3e5f5", screen:"ChatList"       },
];

function Icon({lib,name,size,color}) {
  if(lib==="mci") return <MaterialCommunityIcons name={name} size={size} color={color}/>;
  if(lib==="mi")  return <MaterialIcons name={name} size={size} color={color}/>;
  return <Ionicons name={name} size={size} color={color}/>;
}

function getVegIcon(name="") {
  const n=name.toLowerCase();
  if(n.includes("carrot"))  return {icon:"carrot", color:"#e65100",bg:"#fff3e0"};
  if(n.includes("tomato"))  return {icon:"food-apple-outline", color:"#c62828",bg:"#ffebee"};
  if(n.includes("leek"))    return {icon:"sprout", color:"#2e7d32",bg:"#e8f5e9"};
  if(n.includes("cabbage")) return {icon:"leaf", color:"#388e3c",bg:"#f1f8e9"};
  if(n.includes("bean"))    return {icon:"seed-outline", color:"#558b2f",bg:"#f9fbe7"};
  if(n.includes("broccoli"))return {icon:"broccoli", color:"#388e3c",bg:"#e8f5e9"};
  if(n.includes("potato"))  return {icon:"food", color:"#795548",bg:"#efebe9"};
  if(n.includes("onion"))   return {icon:"circle-slice-8", color:"#7b1fa2",bg:"#f3e5f5"};
  return {icon:"leaf", color:"#4a6741",bg:"#e8f5e9"};
}

// Handles the real photos JSONB shape: [{ filename, url, is_cover }]
function parsePhotos(photos) {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos;
  if (typeof photos === "string" && photos !== "null") {
    try { return JSON.parse(photos); } catch { return []; }
  }
  return [];
}
function firstPhotoUri(photos) {
  const arr = parsePhotos(photos);
  const first = arr[0];
  const path = typeof first === "string" ? first : first?.url;
  return path ? `${FARMER_URL}${path}` : null;
}

function SectionHeader({iconLib,iconName,title,onSeeAll}) {
  return (
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <View style={{width:38,height:38,borderRadius:11,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center"}}>
          <Icon lib={iconLib} name={iconName} size={20} color={THEME.primary}/>
        </View>
        <Text style={{fontSize:15,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>{title}</Text>
      </View>
      {onSeeAll&&(
        <TouchableOpacity onPress={onSeeAll}
          style={{flexDirection:"row",alignItems:"center",gap:2,backgroundColor:THEME.primaryBg,paddingHorizontal:12,paddingVertical:6,borderRadius:20}}>
          <Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.primary}}>See All</Text>
          <MaterialIcons name="chevron-right" size={14} color={THEME.primary}/>
        </TouchableOpacity>
      )}
    </View>
  );
}

function DistrictScroll() {
  const scrollRef = useRef(null);
  const offsetX   = useRef(0);
  const doubled   = [...SL_DISTRICTS, ...SL_DISTRICTS];

  useEffect(()=>{
    let frame;
    const SPEED = 0.6;
    const TOTAL_WIDTH = SL_DISTRICTS.length * 110;
    const tick = ()=>{
      offsetX.current += SPEED;
      if(offsetX.current >= TOTAL_WIDTH) offsetX.current = 0;
      scrollRef.current?.scrollTo({x: offsetX.current, animated: false});
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return ()=> cancelAnimationFrame(frame);
  },[]);

  return (
    <View style={{marginBottom:20}}>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,marginBottom:10,gap:8}}>
        <Ionicons name="location-outline" size={15} color={THEME.primary}/>
        <Text style={{fontSize:13,fontFamily:"Poppins_600SemiBold",color:THEME.textDark}}>
          Farms delivering island-wide
        </Text>
      </View>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        contentContainerStyle={{paddingHorizontal:20,gap:8}}>
        {doubled.map((d,i)=>(
          <View key={i} style={{
            backgroundColor:THEME.card,borderRadius:20,paddingHorizontal:14,paddingVertical:7,
            borderWidth:1,borderColor:THEME.border,flexDirection:"row",alignItems:"center",gap:5,
          }}>
            <Ionicons name="pin-outline" size={11} color={THEME.primary}/>
            <Text style={{fontSize:12,fontFamily:"Poppins_500Medium",color:THEME.textMid,whiteSpace:"nowrap"}}>{d}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function BuyerHome({navigation,route}) {
  const firstName = route?.params?.firstName||"Buyer";
  const lastName  = route?.params?.lastName||"";
  const buyerId   = route?.params?.id||route?.params?.buyerId;
  const token     = route?.params?.token;
  const district  = route?.params?.district||"";

  const [searchQuery,setSearchQuery]=useState("");
  const [searchFocused,setSearchFocused]=useState(false);
  const [vegetables,setVegetables]=useState([]);
  const [myOrders,setMyOrders]=useState([]);
  const [stats,setStats]=useState({totalOrders:0,activeOrders:0,totalSpent:0});
  const [loading,setLoading]=useState(true);

  const [fontsLoaded]=useFonts({
    Poppins_400Regular,Poppins_500Medium,
    Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold,
  });

  useEffect(()=>{
    async function fetchData(){
      try{
        const headers={Authorization:"Bearer "+token,"Content-Type":"application/json","ngrok-skip-browser-warning":"true"};
        const [vegRes,ordersRes,statsRes]=await Promise.all([
          fetch(BASE_URL+"/listings/vegetables",{headers}),
          fetch(BASE_URL+"/orders/buyer/"+buyerId+"?limit=3",{headers}),
          fetch(BASE_URL+"/buyers/"+buyerId+"/stats",{headers}),
        ]);
        const vegData    = await vegRes.json();
        const ordersData = await ordersRes.json();
        const statsData  = await statsRes.json();
        if(vegData.success)    setVegetables(vegData.data);
        if(ordersData.success) setMyOrders(ordersData.data);
        if(statsData.success)  setStats(statsData.data);
      }catch(err){console.error("BuyerHome fetch error:",err.message);}
      finally{setLoading(false);}
    }
    fetchData();
  },[]);

  const filteredVegetables = vegetables.filter(veg=>{
    return veg.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Real listings only — up to 8 shown on the home screen, "See All" for the rest.
  const homeVegetables = filteredVegetables.slice(0,8);
  const navParams = {token, buyerId, id:buyerId};

  if(!fontsLoaded) return (
    <View style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:THEME.bg}}>
      <ActivityIndicator size="large" color={THEME.primary}/>
    </View>
  );

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>

      {/* Header */}
      <View style={{
        flexDirection:"row",alignItems:"center",justifyContent:"space-between",
        paddingHorizontal:20,paddingTop:52,paddingBottom:16,backgroundColor:THEME.bg,
      }}>
        <View style={{flex:1}}>
          <View style={{flexDirection:"row",alignItems:"center",gap:6,marginBottom:2}}>
            <Ionicons name="sunny-outline" size={14} color={THEME.gold}/>
            <Text style={{fontSize:13,fontFamily:"Poppins_500Medium",color:THEME.gold}}>
              Welcome back!
            </Text>
          </View>
          <Text style={{fontSize:24,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark,lineHeight:30}}>
            {firstName} {lastName} 👋
          </Text>
          <Text style={{fontSize:12,fontFamily:"Poppins_400Regular",color:THEME.textLight,marginTop:2}}>
            Find fresh vegetables from local farmers
          </Text>
        </View>

        <View style={{flexDirection:"row",gap:10}}>
          <TouchableOpacity
            onPress={()=>navigation.navigate("Notifications",navParams)}
            style={{width:40,height:40,borderRadius:12,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center",position:"relative"}}>
            <Ionicons name="notifications-outline" size={20} color={THEME.primary}/>
            <View style={{position:"absolute",top:8,right:8,width:8,height:8,borderRadius:4,backgroundColor:"#e53935",borderWidth:1.5,borderColor:THEME.bg}}/>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={()=>navigation.navigate("BuyerProfile",navParams)}
            style={{width:40,height:40,borderRadius:12,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center"}}>
            <Ionicons name="person-outline" size={20} color={THEME.primary}/>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{flex:1}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:40}}>

        {/* Search Bar */}
        <View style={{paddingHorizontal:20,marginBottom:15}}>
          <View style={{
            flexDirection:"row",alignItems:"center",backgroundColor:THEME.card,
            borderRadius:12,paddingHorizontal:14,paddingVertical:4,
            borderWidth:1,borderColor:searchFocused?THEME.primary:THEME.border,gap:5,
          }}>
            <Ionicons name="search-outline" size={15} color={THEME.textLight}/>
            <TextInput
              style={{fontSize:14,fontFamily:"Poppins_400Regular",color:THEME.textDark}}
              placeholder="Search vegetables, farms..."
              placeholderTextColor={THEME.textLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={()=>setSearchFocused(true)}
              onBlur={()=>setSearchFocused(false)}
            />
            {searchQuery.length>0&&(
              <TouchableOpacity onPress={()=>setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={THEME.textLight}/>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Hero banner */}
        <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <View style={{ height: 140, borderRadius: 18, overflow: "hidden" }}>
            <AppImage source={remote.harvest} radius={0} style={{ height: 140 }} />
            <View style={{
              position: "absolute", left: 0, right: 0, bottom: 0,
              padding: 14, backgroundColor: "rgba(10,26,12,0.5)",
            }}>
              <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: "#fff" }}>
                Farm-fresh, every day
              </Text>
              <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: "rgba(255,255,255,0.85)", marginTop: 2 }}>
                Support local farmers • Delivered to your door
              </Text>
            </View>
          </View>
        </View>

        {/* Real Stats Row (from database — orders you've actually placed) */}
        {!loading && stats.totalOrders > 0 && (
          <View style={{ flexDirection:"row", marginHorizontal:20, marginBottom:19, gap:10 }}>
            <View style={{ flex:1, backgroundColor:THEME.card, borderRadius:14, padding:12, borderWidth:1, borderColor:THEME.border, alignItems:"center" }}>
              <Text style={{ fontSize:18, fontFamily:"Poppins_800ExtraBold", color:THEME.textDark }}>{stats.totalOrders}</Text>
              <Text style={{ fontSize:10, fontFamily:"Poppins_500Medium", color:THEME.textLight, marginTop:2 }}>Total Orders</Text>
            </View>
            <View style={{ flex:1, backgroundColor:THEME.card, borderRadius:14, padding:12, borderWidth:1, borderColor:THEME.border, alignItems:"center" }}>
              <Text style={{ fontSize:18, fontFamily:"Poppins_800ExtraBold", color:THEME.textDark }}>{stats.activeOrders}</Text>
              <Text style={{ fontSize:10, fontFamily:"Poppins_500Medium", color:THEME.textLight, marginTop:2 }}>Active</Text>
            </View>
            <View style={{ flex:1, backgroundColor:THEME.card, borderRadius:14, padding:12, borderWidth:1, borderColor:THEME.border, alignItems:"center" }}>
              <Text style={{ fontSize:18, fontFamily:"Poppins_800ExtraBold", color:THEME.textDark }}>Rs {stats.totalSpent >= 1000 ? `${(stats.totalSpent/1000).toFixed(1)}K` : stats.totalSpent}</Text>
              <Text style={{ fontSize:10, fontFamily:"Poppins_500Medium", color:THEME.textLight, marginTop:2 }}>Total Spent</Text>
            </View>
          </View>
        )}

        {/* 20% OFF Promo Card — moved above the Quick Action cards */}
        <View style={{marginHorizontal:20,marginBottom:19}}>
          <View style={{
            backgroundColor:"#1b5e20",borderRadius:18,padding:18,
            flexDirection:"row",alignItems:"center",justifyContent:"space-between",
            overflow:"hidden",
          }}>
            <View style={{
              position:"absolute",right:-30,top:-30,
              width:120,height:120,borderRadius:60,
              backgroundColor:"rgba(255,255,255,0.07)",
            }}/>
            <View style={{
              position:"absolute",right:40,bottom:-40,
              width:100,height:100,borderRadius:50,
              backgroundColor:"rgba(255,255,255,0.05)",
            }}/>
            <View style={{flex:1}}>
              <View style={{
                backgroundColor:"rgba(255,255,255,0.15)",
                alignSelf:"flex-start",borderRadius:20,
                paddingHorizontal:10,paddingVertical:4,marginBottom:8,
              }}>
                <Text style={{fontSize:10,fontFamily:"Poppins_600SemiBold",color:"#fff"}}>
                  🎉 LIMITED OFFER
                </Text>
              </View>
              <Text style={{fontSize:22,fontFamily:"Poppins_800ExtraBold",color:"#FFD54F"}}>
                20% OFF
              </Text>
              <Text style={{fontSize:13,fontFamily:"Poppins_500Medium",color:"rgba(255,255,255,0.9)",marginTop:2}}>
                On all fresh vegetables today
              </Text>
              <TouchableOpacity
                onPress={()=>navigation.navigate("VegetableList",navParams)}
                style={{
                  backgroundColor:"#FFD54F",borderRadius:10,
                  paddingHorizontal:16,paddingVertical:8,
                  alignSelf:"flex-start",marginTop:12,
                  flexDirection:"row",alignItems:"center",gap:6,
                }}>
                <Text style={{fontSize:12,fontFamily:"Poppins_700Bold",color:"#1b5e20"}}>
                  Shop Now
                </Text>
                <MaterialIcons name="arrow-forward" size={14} color="#1b5e20"/>
              </TouchableOpacity>
            </View>
            <View style={{alignItems:"center",justifyContent:"center",marginLeft:10}}>
              <Text style={{fontSize:56}}>🥦</Text>
            </View>
          </View>
        </View>

        {/* Quick Action Cards */}
        <View style={{paddingHorizontal:10,marginBottom:19}}>
          <View style={{flexDirection:"row",gap:10,marginBottom:10}}>
            {QUICK_ACTIONS.map((action,i)=>(
              <TouchableOpacity key={i} activeOpacity={0.75}
                onPress={()=>navigation.navigate(action.screen,navParams)}
                style={{
                  flex:1,backgroundColor:THEME.card,borderRadius:16,
                  paddingVertical:18,paddingHorizontal:10,
                  alignItems:"center",justifyContent:"center",
                  borderWidth:1,borderColor:THEME.border,
                  shadowColor:THEME.primaryDark,
                  shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2,
                }}>
                <View style={{
                  width:44,height:44,borderRadius:12,
                  backgroundColor:action.iconBg,
                  alignItems:"center",justifyContent:"center",marginBottom:8,
                }}>
                  <Icon lib={action.lib} name={action.icon} size={22} color={action.iconColor}/>
                </View>
                <Text style={{
                  fontSize:11,fontFamily:"Poppins_600SemiBold",
                  color:THEME.textDark,textAlign:"center",lineHeight:15,
                }}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* District Scroll */}
        <DistrictScroll />

        {/* Fresh Vegetables — real listings farmers have actually uploaded */}
        <View style={{paddingHorizontal:20,marginBottom:24}}>
          <SectionHeader iconLib="ion" iconName="leaf-outline" title="Fresh Vegetables" onSeeAll={()=>navigation.navigate("VegetableList",navParams)}/>

          {loading ? (
            <ActivityIndicator color={THEME.primary} style={{ marginTop: 12 }} />
          ) : homeVegetables.length === 0 ? (
            <View style={{ alignItems:"center", paddingVertical: 24 }}>
              <MaterialCommunityIcons name="sprout-outline" size={36} color={THEME.textLight} />
              <Text style={{ fontSize:13, fontFamily:"Poppins_500Medium", color:THEME.textLight, marginTop:8, textAlign:"center" }}>
                No vegetables listed yet.{"\n"}Check back soon — farmers add new stock regularly.
              </Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:14}}>
              {homeVegetables.map((veg,i)=>{
                const photoUri = firstPhotoUri(veg.photos);
                const iconMeta = getVegIcon(veg.name);
                return (
                  <TouchableOpacity key={veg.id ?? i} style={{
                    width:150,backgroundColor:THEME.card,borderRadius:16,padding:10,
                    borderWidth:1,borderColor:THEME.border,alignItems:"center",gap:6,
                  }} onPress={()=>navigation.navigate("VegetableDetail",{...navParams,listing:veg,vegetableId:veg.id})}>
                    {photoUri ? (
                      <Image
                        source={{ uri: photoUri }}
                        style={{ width:130, height:90, borderRadius:14, backgroundColor: iconMeta.bg }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{
                        width:130,height:90,borderRadius:14,
                        backgroundColor:iconMeta.bg,
                        alignItems:"center",justifyContent:"center",
                      }}>
                        <Ionicons name={iconMeta.icon} size={30} color={iconMeta.color}/>
                      </View>
                    )}
                    <Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.textDark,textAlign:"center"}} numberOfLines={1}>{veg.name}</Text>
                    <Text style={{fontSize:12,fontFamily:"Poppins_500Medium",color:THEME.textMid}}>Rs {veg.price_per_kg ?? veg.price}/kg</Text>
                    <Text style={{fontSize:10,fontFamily:"Poppins_400Regular",color:THEME.textLight}} numberOfLines={1}>{veg.farm_name || veg.farmer || veg.district}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

      </ScrollView>
    </View>
  );
}