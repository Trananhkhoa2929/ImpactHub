import CampaignList from "@/components/screens/CampaignList";
import {HomeHero} from "@/components/home/HomeHero";
import {HomeTemplateSections} from "@/components/home/HomeTemplateSections";
export default function Home(){return <div className="home-view"><HomeHero/><section className="home-campaign-section" id="discover"><CampaignList/></section><HomeTemplateSections/></div>}
